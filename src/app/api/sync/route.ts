import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { notifyClientPaymentConfirmed } from '@/lib/email/notify';
import { sendWebhook, buildPaymentValidatedPayload } from '@/lib/security/webhook';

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
  if (sms.parsed_reference) {
    const { data } = await supabase
      .from('payment_requests')
      .select('id, reference, amount_expected, receiver_id, created_at, status, delivery_confirmation_required')
      .in('receiver_id', receiverIds)
      .eq('reference', sms.parsed_reference)
      .in('status', ['awaiting_payment', 'paid_pending_verif', 'verifying'])
      .single();

    if (data) {
      return { request: data, score: 100, details: { matched_by: 'reference' } };
    }
  }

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
      return { request: candidates[0], score: 60, details: { matched_by: 'amount_unique' } };
    }

    if (candidates && candidates.length > 1) {
      return { request: null, score: 30, details: { matched_by: 'amount_ambiguous', candidates: candidates.length } };
    }
  }

  return { request: null, score: 0, details: { matched_by: 'none' } };
}

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = syncSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;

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
        requires_receiver_action: false,
        message: 'Aucun receiver associé à ce compte',
      });
    }

    let syncedCount = 0;
    let matchedCount = 0;
    let validatedCount = 0;
    let anyRequiresAction = false;
    const processed: any[] = [];

    for (const sms of result.data.sms) {
      try {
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
          processed.push({
            status: 'insert_failed',
            requires_receiver_action: false,
            error: smsErr.message,
          });
          continue;
        }

        syncedCount += 1;

        const match = await findMatchingRequest(supabase, receiverIds, sms);

        if (!match.request) {
          processed.push({
            sms_id: smsEvent.id,
            status: 'no_match',
            requires_receiver_action: false,
            score: match.score,
          });
          continue;
        }

        matchedCount += 1;
        const req_ = match.request;

        const amountOk = sms.parsed_amount != null && sms.parsed_amount >= req_.amount_expected;
        const datetimeOk = sms.parsed_datetime != null && new Date(sms.parsed_datetime) >= new Date(req_.created_at);
        const operatorOk = sms.parsed_operator != null;
        const referenceMatched = match.details.matched_by === 'reference';
        const canAutoValidate = referenceMatched && amountOk && datetimeOk;

        await supabase
          .from('sms_events')
          .update({
            matched_request_id: req_.id,
            match_score: match.score,
            match_details: match.details,
            processed: true,
            processed_at: new Date().toISOString(),
          })
          .eq('id', smsEvent.id);

        if (canAutoValidate) {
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
          if (txId) updateData.transaction_id = txId;

          const { error: updErr } = await supabase
            .from('payment_requests')
            .update(updateData)
            .eq('id', req_.id)
            .in('status', ['awaiting_payment', 'paid_pending_verif', 'verifying']);

          if (!updErr) {
            validatedCount += 1;

            notifyClientPaymentConfirmed(req_.id).catch((err) =>
              console.error('[Sync] Erreur notifyClientPaymentConfirmed:', err)
            );

            buildPaymentValidatedPayload(req_.id)
              .then((payload) => {
                if (payload) {
                  sendWebhook(req_.receiver_id, payload, req_.id).catch((err) =>
                    console.error('[Sync] Erreur webhook:', err)
                  );
                }
              })
              .catch((err) => console.error('[Sync] Erreur buildWebhookPayload:', err));

            processed.push({
              sms_id: smsEvent.id,
              request_id: req_.id,
              reference: req_.reference,
              status: 'auto_validated',
              requires_receiver_action: false,
              score: match.score,
            });
          } else {
            processed.push({
              sms_id: smsEvent.id,
              request_id: req_.id,
              status: 'update_failed',
              requires_receiver_action: false,
              error: updErr.message,
            });
          }
        } else {
          // Pas d'auto-validation → le receveur doit confirmer manuellement
          anyRequiresAction = true;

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
            .eq('id', req_.id);

          processed.push({
            sms_id: smsEvent.id,
            request_id: req_.id,
            reference: req_.reference,
            status: 'pending_manual',
            requires_receiver_action: true,
            score: match.score,
          });
        }
      } catch (err: any) {
        console.error('[Sync] Erreur traitement SMS:', err);
        processed.push({ status: 'error', requires_receiver_action: false, error: err.message });
      }
    }

    return apiSuccess({
      synced: syncedCount,
      matched: matchedCount,
      validated: validatedCount,
      requires_receiver_action: anyRequiresAction,
      processed,
    });
  } catch (error: any) {
    console.error('Erreur API Sync:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
