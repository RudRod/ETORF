import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { notifyClientPaymentConfirmed } from '@/lib/email/notify';

// =====================================================================
// Schéma de validation Zod
// =====================================================================

const smsItemSchema = z.object({
  raw_sms: z.string().min(10),
  sender: z.string().optional().nullable(),
  sms_date: z.number().optional().nullable(),
  parsed_amount: z.number().optional().nullable(),
  parsed_operator: z.string().optional().nullable(),
  parsed_reference: z.string().optional().nullable(),
  parsed_datetime: z.string().optional().nullable(),
  parsed_transaction_id: z.string().optional().nullable(),
});

const syncSchema = z.object({
  sms: z.array(smsItemSchema).min(1, 'Au moins un SMS requis').max(100),
});

// =====================================================================
// Matching d'un SMS avec les demandes en attente
// =====================================================================

type MatchedRequest = {
  id: string;
  reference: string;
  amount_expected: number;
  receiver_id: string;
  created_at: string;
  status: string;
  delivery_confirmation_required: boolean;
};

async function findMatchingRequest(
  supabase: any,
  receiverIds: string[],
  sms: z.infer<typeof smsItemSchema>
): Promise<{ request: MatchedRequest | null; score: number; details: any }> {
  // Priorité 1 : matching par référence (critère fort)
  if (sms.parsed_reference) {
    const { data } = await supabase
      .from('payment_requests')
      .select('id, reference, amount_expected, receiver_id, created_at, status, delivery_confirmation_required')
      .in('receiver_id', receiverIds)
      .eq('reference', sms.parsed_reference)
      .in('status', ['awaiting_payment', 'paid_pending_verif', 'verifying'])
      .single();

    if (data) {
      return {
        request: data,
        score: 100,
        details: { matched_by: 'reference' },
      };
    }
  }

  // Priorité 2 : matching par montant + date (moins fiable)
  // On cherche les demandes en attente dont le montant correspond exactement
  // et dont la date-heure du SMS est postérieure à la demande.
  if (sms.parsed_amount) {
    const { data: candidates } = await supabase
      .from('payment_requests')
      .select('id, reference, amount_expected, receiver_id, created_at, status, delivery_confirmation_required')
      .in('receiver_id', receiverIds)
      .eq('amount_expected', sms.parsed_amount)
      .in('status', ['paid_pending_verif', 'verifying'])
      .order('created_at', { ascending: false })
      .limit(5);

    if (candidates && candidates.length === 1) {
      // Un seul candidat → probable
      return {
        request: candidates[0],
        score: 60,
        details: { matched_by: 'amount_unique' },
      };
    }

    if (candidates && candidates.length > 1) {
      // Plusieurs candidats → ambigu, on ne valide pas auto
      return {
        request: null,
        score: 30,
        details: { matched_by: 'amount_ambiguous', candidates: candidates.length },
      };
    }
  }

  return { request: null, score: 0, details: { matched_by: 'none' } };
}

// =====================================================================
// Route POST /api/sync
// =====================================================================

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = syncSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;

    // 1. Récupérer les receivers du compte
    const { data: receivers } = await supabase
      .from('fund_receivers')
      .select('id')
      .eq('account_id', user.account_id);

    const receiverIds = (receivers || []).map((r: any) => r.id);
    if (receiverIds.length === 0) {
      return apiSuccess({
        synced: 0,
        matched: 0,
        validated: 0,
        message: 'Aucun receiver associé à ce compte',
      });
    }

    let syncedCount = 0;
    let matchedCount = 0;
    let validatedCount = 0;
    const processed: any[] = [];

    // 2. Traiter chaque SMS
    for (const sms of result.data.sms) {
      try {
        // 2a. Enregistrer le SMS dans sms_events
        const smsDate = sms.sms_date ? new Date(sms.sms_date).toISOString() : new Date().toISOString();

        // On associe le SMS au premier receiver (le plus probable)
        // (plus tard : on pourra affiner par opérateur ou référence)
        const receiverId = receiverIds[0];

        const { data: smsEvent, error: smsErr } = await supabase
          .from('sms_events')
          .insert({
            receiver_id: receiverId,
            raw_sms: sms.raw_sms,
            sender_id: sms.sender || null,
            parsed_operator: sms.parsed_operator || null,
            parsed_amount: sms.parsed_amount || null,
            parsed_reference: sms.parsed_reference || null,
            parsed_datetime: sms.parsed_datetime || null,
            parsed_transaction_id: sms.parsed_transaction_id || null,
            processed: false,
          })
          .select('id')
          .single();

        if (smsErr) {
          console.error('[Sync] Erreur insert sms_event:', smsErr);
          processed.push({ sms: sms.raw_sms.slice(0, 30) + '...', status: 'insert_failed', error: smsErr.message });
          continue;
        }

        syncedCount += 1;

        // 2b. Chercher la demande correspondante
        const match = await findMatchingRequest(supabase, receiverIds, sms);

        if (!match.request) {
          processed.push({
            sms_id: smsEvent.id,
            status: 'no_match',
            score: match.score,
            details: match.details,
          });
          continue;
        }

        matchedCount += 1;

        // 2c. Vérification multicritères
        // On calcule les critères obligatoires :
        // - montant ≥ attendu
        // - date-heure SMS ≥ demande.created_at
        // - opérateur cohérent (si parsé)
        const req = match.request;

        const amountOk =
          sms.parsed_amount != null && sms.parsed_amount >= req.amount_expected;

        const datetimeOk =
          sms.parsed_datetime != null &&
          new Date(sms.parsed_datetime) >= new Date(req.created_at);

        // Opérateur : si pas parsé, on considère comme OK (critère non bloquant
        // car l'app Android lit les SMS de réception — l'opérateur est souvent
        // mentionné, mais pas toujours de façon exploitable).
        const operatorOk = sms.parsed_operator != null;

        // Référence : si elle a matché, c'est déjà un signal fort.
        const referenceMatched = match.details.matched_by === 'reference';

        // Verdict : 
        // - Si référence matchée + montant OK + date OK → validation auto
        // - Sinon → on laisse en attente manuelle (le receveur confirmera)
        const canAutoValidate =
          referenceMatched && amountOk && datetimeOk;

        // 2d. Mettre à jour sms_event avec le matched_request_id
        await supabase
          .from('sms_events')
          .update({
            matched_request_id: req.id,
            match_score: match.score,
            match_details: match.details,
            processed: true,
            processed_at: new Date().toISOString(),
          })
          .eq('id', smsEvent.id);

        // 2e. Si auto-validation possible → valider la demande
        if (canAutoValidate) {
          // Récupérer le transaction_id s'il est disponible
          const txId = sms.parsed_transaction_id || null;

          const updateData: any = {
            status: 'validated',
            validated_at: new Date().toISOString(),
            verified_at: new Date().toISOString(),
            sms_event_id: smsEvent.id,
            verification_details: {
              matched_by: match.details.matched_by,
              amount_ok: amountOk,
              datetime_ok: datetimeOk,
              operator_ok: operatorOk,
              reference_matched: referenceMatched,
              auto_validated: true,
            },
          };

          // Si le transaction_id n'était pas encore renseigné, on le met
          if (txId) {
            updateData.transaction_id = txId;
          }

          const { error: updErr } = await supabase
            .from('payment_requests')
            .update(updateData)
            .eq('id', req.id)
            .in('status', ['awaiting_payment', 'paid_pending_verif', 'verifying']);

          if (!updErr) {
            validatedCount += 1;

            // Notifier le client (non bloquant)
            notifyClientPaymentConfirmed(req.id).catch((err) =>
              console.error('[Sync] Erreur notifyClientPaymentConfirmed:', err)
            );

            processed.push({
              sms_id: smsEvent.id,
              request_id: req.id,
              reference: req.reference,
              status: 'auto_validated',
              score: match.score,
            });
          } else {
            processed.push({
              sms_id: smsEvent.id,
              request_id: req.id,
              status: 'update_failed',
              error: updErr.message,
            });
          }
        } else {
          // Pas de validation auto → on met juste à jour le sms_event_id
          // sur la demande (sans changer le statut). Le receveur pourra confirmer manuellement.
          await supabase
            .from('payment_requests')
            .update({
              sms_event_id: smsEvent.id,
              verification_details: {
                matched_by: match.details.matched_by,
                amount_ok: amountOk,
                datetime_ok: datetimeOk,
                operator_ok: operatorOk,
                reference_matched: referenceMatched,
                auto_validated: false,
                reason: 'manual_confirmation_required',
              },
            })
            .eq('id', req.id);

          processed.push({
            sms_id: smsEvent.id,
            request_id: req.id,
            reference: req.reference,
            status: 'pending_manual',
            score: match.score,
          });
        }
      } catch (err: any) {
        console.error('[Sync] Erreur traitement SMS:', err);
        processed.push({ status: 'error', error: err.message });
      }
    }

    return apiSuccess({
      synced: syncedCount,
      matched: matchedCount,
      validated: validatedCount,
      processed,
    });
  } catch (error: any) {
    console.error('Erreur API Sync:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
