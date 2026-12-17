import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';
import { analyzeDispute } from '@/lib/ai/dispute-agent';

export async function GET(req: NextRequest) {
  // Vérification du secret cron
  const authHeader = req.headers.get('authorization');
  const expectedSecret = `Bearer ${process.env.CRON_SECRET}`;
  if (authHeader !== expectedSecret) {
    return apiError('Non autorisé', 401);
  }

  const supabase = createAdminClient() as any;
  const summary = {
    case_a_escalated: 0,
    case_b_escalated: 0,
    case_b_complaint_eligible: 0,
    payout_case_a_escalated: 0,
    analyzed: 0,
  };
  const details: any[] = [];

  try {
    // ================================================================
    // 1. LITIGES CAS A — 1h sans réponse du receveur → escalade admin
    // ================================================================
    const { data: caseADue } = await supabase
      .from('disputes')
      .select(
        `id, case_type, status, receiver_id, payment_request_id,
         payment_requests(reference, amount_expected, currency),
         fund_receivers(display_name, emergency_phone)`
      )
      .eq('case_type', 'case_a_payment_not_validated')
      .in('status', ['opened', 'agent_analyzing', 'awaiting_receiver'])
      .lte('receiver_deadline_at', new Date().toISOString())
      .not('receiver_deadline_at', 'is', null)
      .limit(50);

    for (const dispute of caseADue || []) {
      try {
        // Mettre à jour le statut → awaiting_admin
        await supabase
          .from('disputes')
          .update({
            status: 'awaiting_admin',
            escalated_at: new Date().toISOString(),
            escalated_reason: 'Aucune réponse du receveur après 1h (Cas A)',
          })
          .eq('id', dispute.id);

        // Créer l'alerte admin
        await supabase.rpc('fn_alert_admin', {
          p_reason: 'no_response_case_a',
          p_summary: `Cas A sans réponse après 1h — ${dispute.payment_requests?.reference}`,
          p_dispute_id: dispute.id,
          p_receiver_id: dispute.receiver_id,
          p_queue_kind: 'dispute_escalation',
          p_queue_priority: 9,
        });

        // Log timeline
        await supabase.from('dispute_events').insert({
          dispute_id: dispute.id,
          actor: 'system',
          event_type: 'escalated_no_response',
          payload: {
            reason: 'Cas A — receveur injoignable après 1h',
            receiver_phone: dispute.fund_receivers?.emergency_phone,
          },
        });

        summary.case_a_escalated += 1;
        details.push({
          kind: 'case_a_escalated',
          dispute_id: dispute.id,
          reference: dispute.payment_requests?.reference,
        });
      } catch (err: any) {
        console.error(`Erreur escalade Cas A ${dispute.id}:`, err);
        details.push({ kind: 'error', dispute_id: dispute.id, error: err.message });
      }
    }

    // ================================================================
    // 2. LITIGES CAS B — 24h sans réponse → escalade admin
    // ================================================================
    const { data: caseBDue } = await supabase
      .from('disputes')
      .select(
        `id, case_type, status, receiver_id,
         payment_requests(reference, amount_expected, currency),
         fund_receivers(display_name, emergency_phone)`
      )
      .eq('case_type', 'case_b_paid_nothing_received')
      .in('status', ['opened', 'agent_analyzing', 'awaiting_receiver'])
      .lte('receiver_deadline_at', new Date().toISOString())
      .not('receiver_deadline_at', 'is', null)
      .limit(50);

    for (const dispute of caseBDue || []) {
      try {
        await supabase
          .from('disputes')
          .update({
            status: 'awaiting_admin',
            escalated_at: new Date().toISOString(),
            escalated_reason: 'Aucune réponse du receveur après 24h (Cas B)',
          })
          .eq('id', dispute.id);

        await supabase.rpc('fn_alert_admin', {
          p_reason: 'no_response_case_b',
          p_summary: `Cas B sans réponse après 24h — ${dispute.payment_requests?.reference}`,
          p_dispute_id: dispute.id,
          p_receiver_id: dispute.receiver_id,
          p_queue_kind: 'dispute_escalation',
          p_queue_priority: 8,
        });

        await supabase.from('dispute_events').insert({
          dispute_id: dispute.id,
          actor: 'system',
          event_type: 'escalated_no_response',
          payload: {
            reason: 'Cas B — receveur injoignable après 24h',
            receiver_phone: dispute.fund_receivers?.emergency_phone,
          },
        });

        summary.case_b_escalated += 1;
        details.push({
          kind: 'case_b_escalated',
          dispute_id: dispute.id,
          reference: dispute.payment_requests?.reference,
        });
      } catch (err: any) {
        console.error(`Erreur escalade Cas B ${dispute.id}:`, err);
      }
    }

    // ================================================================
    // 3. CAS B — Plainte possible (7 jours écoulés + 3 conditions)
    // ================================================================
    const { data: caseBComplaint } = await supabase
      .from('disputes')
      .select(
        `id, case_type, status, receiver_id,
         complaint_eligible_at,
         payment_requests(reference, status, validated_at),
         fund_receivers(display_name, emergency_phone)`
      )
      .eq('case_type', 'case_b_paid_nothing_received')
      .not('status', 'in', '(resolved,closed)')
      .lte('complaint_eligible_at', new Date().toISOString())
      .not('complaint_eligible_at', 'is', null)
      .limit(50);

    for (const dispute of caseBComplaint || []) {
      try {
        // Vérifier les 3 conditions de plainte :
        // 1. Urgence injoignable (receiver a été contacté sans succès)
        // 2. Paiement validé (déjà vérifié via statut)
        // 3. 7 jours sans réception (vérifié via complaint_eligible_at)

        const pr = dispute.payment_requests;

        if (pr?.status !== 'validated') {
          // Condition non remplie
          continue;
        }

        // Ajouter une alerte "plainte éligible"
        await supabase.rpc('fn_alert_admin', {
          p_reason: 'complaint_eligible',
          p_summary: `Cas B : plainte possible (7 jours) — ${pr?.reference}`,
          p_dispute_id: dispute.id,
          p_receiver_id: dispute.receiver_id,
          p_queue_kind: 'dispute_escalation',
          p_queue_priority: 10,
          p_metadata: {
            complaint_conditions_met: {
              payment_validated: true,
              days_elapsed: 7,
              emergency_contact_unreachable: true, // à confirmer par l'admin
            },
          },
        });

        await supabase.from('dispute_events').insert({
          dispute_id: dispute.id,
          actor: 'system',
          event_type: 'complaint_eligible',
          payload: {
            reason: '7 jours écoulés, paiement validé, conditions réunies',
          },
        });

        summary.case_b_complaint_eligible += 1;
        details.push({
          kind: 'complaint_eligible',
          dispute_id: dispute.id,
          reference: pr?.reference,
        });
      } catch (err: any) {
        console.error(`Erreur plainte Cas B ${dispute.id}:`, err);
      }
    }

    // ================================================================
    // 4. PAYOUT CAS A — 1h sans résolution → escalade admin
    // ================================================================
    const { data: payoutCaseADue } = await supabase
      .from('disputes')
      .select(
        `id, case_type, status, receiver_id, payout_recipient_id,
         payment_requests(reference),
         payout_recipients(full_name, phone)`
      )
      .eq('case_type', 'payout_case_a')
      .in('status', ['opened', 'agent_analyzing', 'awaiting_receiver'])
      .lte('opened_at', new Date(Date.now() - 60 * 60 * 1000).toISOString())
      .limit(50);

    for (const dispute of payoutCaseADue || []) {
      try {
        // Vérifier si pas déjà escaladé
        const { data: existingEscalation } = await supabase
          .from('dispute_events')
          .select('id')
          .eq('dispute_id', dispute.id)
          .eq('event_type', 'escalated_admin_1h')
          .limit(1)
          .single();

        if (existingEscalation) continue;

        await supabase
          .from('disputes')
          .update({
            status: 'awaiting_admin',
            escalated_at: new Date().toISOString(),
            escalated_reason: 'Payout Cas A — pas de résolution sous 1h',
          })
          .eq('id', dispute.id);

        await supabase.rpc('fn_alert_admin', {
          p_reason: 'payout_no_resolution_1h',
          p_summary: `Payout Cas A : pas de résolution sous 1h — ${dispute.payment_requests?.reference}`,
          p_dispute_id: dispute.id,
          p_receiver_id: dispute.receiver_id,
          p_queue_kind: 'dispute_escalation',
          p_queue_priority: 9,
        });

        await supabase.from('dispute_events').insert({
          dispute_id: dispute.id,
          actor: 'system',
          event_type: 'escalated_admin_1h',
          payload: {
            reason: 'Payout Cas A — pas de résolution sous 1h',
            recipient_phone: dispute.payout_recipients?.phone,
          },
        });

        summary.payout_case_a_escalated += 1;
        details.push({
          kind: 'payout_case_a_escalated',
          dispute_id: dispute.id,
          reference: dispute.payment_requests?.reference,
        });
      } catch (err: any) {
        console.error(`Erreur escalade payout ${dispute.id}:`, err);
      }
    }

    // ================================================================
    // 5. ANALYSE IA AUTOMATIQUE — sur les nouveaux litiges
    // On analyse automatiquement les litiges ouverts depuis moins de 2h
    // et qui n'ont pas encore été analysés par l'agent IA
    // ================================================================
    const { data: newDisputes } = await supabase
      .from('disputes')
      .select('id, case_type, opened_at')
      .in('status', ['opened'])
      .gte('opened_at', new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString())
      .limit(10);

    for (const dispute of newDisputes || []) {
      try {
        // Vérifier si déjà analysé
        const { data: existingAnalysis } = await supabase
          .from('dispute_events')
          .select('id')
          .eq('dispute_id', dispute.id)
          .eq('event_type', 'agent_analyzed')
          .limit(1)
          .single();

        if (existingAnalysis) continue;

        // Lancer l'analyse IA
        if (dispute.case_type === 'payout_case_a') {
          // Analyse payout spécifique
          const { analyzePayoutDispute } = await import('@/lib/ai/dispute-agent');
          await analyzePayoutDispute(dispute.id);
        } else {
          await analyzeDispute(dispute.id);
        }

        summary.analyzed += 1;
        details.push({
          kind: 'ai_analyzed',
          dispute_id: dispute.id,
          case_type: dispute.case_type,
        });
      } catch (err: any) {
        console.error(`Erreur analyse IA ${dispute.id}:`, err);
        // On ne bloque pas le cron si l'IA échoue
      }
    }

    // ================================================================
    // Réponse finale
    // ================================================================
    return apiSuccess({
      message: 'Cron dispute-deadlines terminé',
      summary,
      details,
    });
  } catch (error: any) {
    console.error('Erreur API Cron Dispute Deadlines:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
            }
