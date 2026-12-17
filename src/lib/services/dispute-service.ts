import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  CaseAInput,
  CaseBInput,
  CaseCInput,
  PayoutCaseAInput,
  ReceiverResponseInput,
  AdminDecisionInput,
} from '@/lib/api/schemas/dispute';

// =====================================================================
// Helpers internes
// =====================================================================

async function findPaymentRequestByReference(supabase: any, reference: string) {
  const { data, error } = await supabase
    .from('payment_requests')
    .select(
      `id, reference, status, amount_expected, currency, validated_at, created_at,
       client_email, client_phone, receiver_id, delivery_confirmation_required,
       delivery_concluded_at,
       fund_receivers(id, account_id, display_name, emergency_phone, accounts(email, full_name))`
    )
    .eq('reference', reference)
    .single();

  if (error || !data) throw new Error('Transaction introuvable');
  return data;
}

async function getReceiverAccountEmail(supabase: any, receiverId: string) {
  const { data } = await supabase
    .from('fund_receivers')
    .select('accounts(email)')
    .eq('id', receiverId)
    .single();
  return (data as any)?.accounts?.email || null;
}

async function logTimelineEvent(
  supabase: any,
  paymentRequestId: string,
  step: string,
  actor: string,
  message: string,
  metadata: any = {}
) {
  await supabase.from('transaction_timeline').insert({
    payment_request_id: paymentRequestId,
    step,
    actor,
    message,
    metadata,
  });
}

// =====================================================================
// CAS A — Le client a payé, mais son paiement n'est pas validé
//
// Délais :
// - Signalement : entre 1h et 2h après l'heure du transfert
// - Agent IA alerte le receveur immédiatement (email)
// - Attente receveur : 1 heure
// - Si pas de réponse → admin humain prend le relais
// =====================================================================

export async function openCaseA(data: CaseAInput) {
  const supabase = createAdminClient() as any;

  // 1. Retrouver la transaction
  const pr = await findPaymentRequestByReference(supabase, data.reference);

  // 2. Vérifier que le paiement n'est pas déjà validé
  if (pr.status === 'validated' || pr.status === 'closed') {
    throw new Error('Cette transaction est déjà validée. Utilisez le Cas B si vous n\'avez rien reçu.');
  }

  if (pr.status === 'expired') {
    throw new Error('Cette transaction est expirée. Contactez le receveur pour une nouvelle demande.');
  }

  // 3. Vérifier qu'aucun litige n'est déjà ouvert sur cette transaction
  const { data: existingDispute } = await supabase
    .from('disputes')
    .select('id, status')
    .eq('payment_request_id', pr.id)
    .not('status', 'in', '(resolved,closed)')
    .limit(1)
    .single();

  if (existingDispute) {
    throw new Error('Un litige est déjà ouvert sur cette transaction');
  }

  // 4. Vérifier le délai (1h à 2h après le transfert)
  // Le client doit avoir soumis son ID de transaction (submitted_at)
  // On calcule le délai à partir de submitted_at
  const submittedAt = pr.submitted_at || pr.created_at;
  const now = new Date();
  const submittedDate = new Date(submittedAt);
  const hoursSinceSubmitted = (now.getTime() - submittedDate.getTime()) / (60 * 60 * 1000);

  // ⚠️ Fenêtre de signalement : 1h à 2h
  // - < 1h : trop tôt, le receveur a peut-être juste besoin de temps
  // - > 2h : trop tard, on passe en Cas B (procédure normale)
  if (hoursSinceSubmitted < 1) {
    throw new Error(
      'Le signalement est possible au minimum 1 heure après la soumission du paiement. Réessayez plus tard.'
    );
  }

  if (hoursSinceSubmitted > 2) {
    throw new Error(
      'Le délai de signalement Cas A (2h) est dépassé. Utilisez le Cas B (procédure normale).'
    );
  }

  // 5. Créer le litige
  const { data: dispute, error: disputeErr } = await supabase
    .from('disputes')
    .insert({
      payment_request_id: pr.id,
      receiver_id: pr.receiver_id,
      case_type: 'case_a_payment_not_validated',
      status: 'opened',
      opened_by: 'client',
      client_email: data.client_email,
      client_phone: data.client_phone || null,
      metadata: {
        reason: data.reason,
        evidence_urls: data.evidence_urls || [],
        submitted_at: submittedAt,
        hours_since_submitted: hoursSinceSubmitted.toFixed(2),
      },
    })
    .select()
    .single();

  if (disputeErr) throw new Error(`Erreur création litige : ${disputeErr.message}`);

  // 6. Timeline
  await logTimelineEvent(
    supabase,
    pr.id,
    'dispute_opened',
    'client',
    `Litige Cas A ouvert : ${data.reason}`,
    { dispute_id: dispute.id }
  );

  // 7. Alerter le receveur par email (via notifyDisputeOpened)
  try {
    const { notifyDisputeOpened } = await import('@/lib/email/notify');
    await notifyDisputeOpened(dispute.id);
  } catch (err) {
    console.error('[Dispute] Erreur notification:', err);
  }

  return {
    dispute_id: dispute.id,
    receiver_deadline_at: dispute.receiver_deadline_at,
    message: 'Litige ouvert. Le receveur a été alerté par email.',
  };
}

// =====================================================================
// CAS B — Paiement validé, mais rien reçu en retour
//
// Délais :
// - Signalement possible immédiatement après la validation
// - Agent IA interroge le receveur, qui a 24h pour répondre
// - Sans réponse → admin humain contacte les numéros d'urgence
// - Plainte possible à 7 jours si les 3 conditions sont réunies :
//   1. Contact d'urgence injoignable
//   2. Paiement validé
//   3. Client n'a rien reçu en 7 jours
// =====================================================================

export async function openCaseB(data: CaseBInput) {
  const supabase = createAdminClient() as any;

  const pr = await findPaymentRequestByReference(supabase, data.reference);

  if (pr.status !== 'validated') {
    throw new Error('Cette transaction n\'est pas encore validée. Utilisez le Cas A si vous avez payé.');
  }

  // Vérifier qu'aucun litige n'est déjà ouvert
  const { data: existingDispute } = await supabase
    .from('disputes')
    .select('id, status')
    .eq('payment_request_id', pr.id)
    .not('status', 'in', '(resolved,closed)')
    .limit(1)
    .single();

  if (existingDispute) {
    throw new Error('Un litige est déjà ouvert sur cette transaction');
  }

  // Créer le litige
  const { data: dispute, error: disputeErr } = await supabase
    .from('disputes')
    .insert({
      payment_request_id: pr.id,
      receiver_id: pr.receiver_id,
      case_type: 'case_b_paid_nothing_received',
      status: 'opened',
      opened_by: 'client',
      client_email: data.client_email,
      client_phone: data.client_phone || null,
      metadata: {
        reason: data.reason,
        evidence_urls: data.evidence_urls || [],
        validated_at: pr.validated_at,
      },
    })
    .select()
    .single();

  if (disputeErr) throw new Error(`Erreur création litige : ${disputeErr.message}`);

  await logTimelineEvent(
    supabase,
    pr.id,
    'dispute_opened',
    'client',
    `Litige Cas B ouvert : ${data.reason}`,
    { dispute_id: dispute.id }
  );

  // Alerter le receveur
  try {
    const { notifyDisputeOpened } = await import('@/lib/email/notify');
    await notifyDisputeOpened(dispute.id);
  } catch (err) {
    console.error('[Dispute] Erreur notification:', err);
  }

  return {
    dispute_id: dispute.id,
    receiver_deadline_at: dispute.receiver_deadline_at,
    complaint_eligible_at: dispute.complaint_eligible_at,
    message: 'Litige Cas B ouvert. Le receveur a 24h pour répondre.',
  };
}

// =====================================================================
// CAS C — Suspension pour fraude (procédure d'examen)
//
// Délai :
// - Licence non remboursée
// - Sous 30 jours : ouverture du dossier d'examen
// - L'agent prépare, un humain décide
// =====================================================================

export async function openCaseC(receiverId: string, data: CaseCInput) {
  const supabase = createAdminClient() as any;

  // Vérifier que le receiver existe
  const { data: receiver } = await supabase
    .from('fund_receivers')
    .select('id, display_name, status')
    .eq('id', receiverId)
    .single();

  if (!receiver) throw new Error('Receveur introuvable');

  // Créer le litige Cas C (pas de payment_request_id)
  const { data: dispute, error: disputeErr } = await supabase
    .from('disputes')
    .insert({
      payment_request_id: null,
      receiver_id: receiverId,
      case_type: 'case_c_suspension',
      status: 'opened',
      opened_by: 'admin',
      metadata: {
        reason: data.reason,
        evidence_urls: data.evidence_urls || [],
      },
    })
    .select()
    .single();

  if (disputeErr) throw new Error(`Erreur création litige : ${disputeErr.message}`);

  // Ajouter dans la file admin
  await supabase.rpc('fn_admin_enqueue', {
    p_kind: 'suspension_review',
    p_summary: `Suspension pour fraude : ${receiver.display_name}`,
    p_receiver_id: receiverId,
    p_dispute_id: dispute.id,
    p_escalation_reason: data.reason,
    p_priority: 8, // haute priorité
  });

  return {
    dispute_id: dispute.id,
    message: 'Dossier de suspension ouvert. L\'admin va examiner.',
  };
}

// =====================================================================
// PAYOUT CAS A — Le destinataire n'a pas reçu les fonds
//
// Preuves obligatoires :
// - Pièce d'identité du destinataire
// - Capture du solde Mobile Money
//
// Workflow :
// - L'agent IA contacte le destinataire → récupère preuves
// - L'agent interroge le payeur
// - Si pas de résolution dans 1h → admin humain prend le relais
// =====================================================================

export async function openPayoutCaseA(data: PayoutCaseAInput) {
  const supabase = createAdminClient() as any;

  // 1. Retrouver le destinataire par référence + téléphone
  // On cherche dans payout_recipients via le payment_request lié
  const { data: pr } = await supabase
    .from('payment_requests')
    .select('id, receiver_id, status, amount_expected')
    .eq('reference', data.reference)
    .single();

  if (!pr) throw new Error('Transaction introuvable');

  // Retrouver le payout_recipient lié à ce payment_request
  const { data: recipient } = await supabase
    .from('payout_recipients')
    .select(
      `id, campaign_id, full_name, phone, operator, amount_expected, status,
       payout_campaigns(id, receiver_id, account_id, slug, reason)`
    )
    .eq('payment_request_id', pr.id)
    .eq('phone', data.recipient_phone)
    .single();

  if (!recipient) {
    throw new Error('Destinataire introuvable pour cette transaction');
  }

  if (recipient.status === 'paid') {
    throw new Error('Ce destinataire a déjà été payé selon nos données');
  }

  // 2. Créer le litige payout
  const { data: dispute, error: disputeErr } = await supabase
    .from('disputes')
    .insert({
      payment_request_id: pr.id,
      receiver_id: pr.receiver_id,
      payout_recipient_id: recipient.id,
      case_type: 'payout_case_a',
      status: 'opened',
      opened_by: 'client',
      client_email: null, // Le destinataire n'a pas de compte ETORF
      client_phone: data.recipient_phone,
      metadata: {
        reason: data.reason,
        identity_document_url: data.identity_document_url,
        balance_proof_url: data.balance_proof_url,
        campaign_id: recipient.campaign_id,
      },
    })
    .select()
    .single();

  if (disputeErr) throw new Error(`Erreur création litige : ${disputeErr.message}`);

  // 3. Mettre à jour le payout_recipient
  await supabase
    .from('payout_recipients')
    .update({
      status: 'disputed',
      identity_document_path: data.identity_document_url,
      balance_proof_path: data.balance_proof_url,
    })
    .eq('id', recipient.id);

  // 4. Timeline
  await logTimelineEvent(
    supabase,
    pr.id,
    'payout_dispute_opened',
    'client',
    `Litige payout ouvert : ${data.reason}`,
    { dispute_id: dispute.id, recipient_phone: data.recipient_phone }
  );

  return {
    dispute_id: dispute.id,
    message: 'Litige payout ouvert. L\'agent IA va analyser le dossier.',
  };
}

// =====================================================================
// RÉPONSE DU RECEVEUR — Confirmer ou infirmer un paiement
// =====================================================================

export async function submitReceiverResponse(
  disputeId: string,
  receiverAccountId: string,
  data: ReceiverResponseInput
) {
  const supabase = createAdminClient() as any;

  // 1. Récupérer le litige
  const { data: dispute, error: dispErr } = await supabase
    .from('disputes')
    .select(
      `id, status, payment_request_id, receiver_id,
       fund_receivers(account_id)`
    )
    .eq('id', disputeId)
    .single();

  if (dispErr || !dispute) throw new Error('Litige introuvable');

  // 2. Vérifier la propriété
  if ((dispute as any).fund_receivers.account_id !== receiverAccountId) {
    throw new Error('Non autorisé');
  }

  // 3. Vérifier le statut
  if (!['opened', 'agent_analyzing', 'awaiting_receiver'].includes(dispute.status)) {
    throw new Error(`Litige déjà traité (statut : ${dispute.status})`);
  }

  // 4. Enregistrer la réponse dans dispute_events
  await supabase.from('dispute_events').insert({
    dispute_id: disputeId,
    actor: 'receiver',
    actor_id: receiverAccountId,
    event_type: `receiver_${data.response}`,
    payload: {
      response: data.response,
      note: data.note || null,
      evidence_urls: data.evidence_urls || [],
    },
  });

  // 5. Mettre à jour le statut du litige selon la réponse
  if (data.response === 'confirmed') {
    // Le receveur confirme → on valide le paiement + reçu QR
    await supabase
      .from('disputes')
      .update({
        status: 'resolved',
        resolution: 'Paiement confirmé par le receveur',
        resolution_code: 'validated',
        resolved_at: new Date().toISOString(),
      })
      .eq('id', disputeId);

    // Valider le payment_request
    if (dispute.payment_request_id) {
      await supabase
        .from('payment_requests')
        .update({
          status: 'validated',
          validated_at: new Date().toISOString(),
          verified_at: new Date().toISOString(),
        })
        .eq('id', dispute.payment_request_id);

      // Timeline
      await logTimelineEvent(
        supabase,
        dispute.payment_request_id,
        'dispute_resolved_receiver_confirmed',
        'receiver',
        'Le receveur a confirmé le paiement',
        { dispute_id: disputeId }
      );
    }

    return {
      resolved: true,
      message: 'Paiement validé. Le reçu QR est généré.',
    };
  }

  if (data.response === 'disconfirmed') {
    // Le receveur infirme → escalade admin humain
    await supabase
      .from('disputes')
      .update({
        status: 'awaiting_admin',
        escalated_at: new Date().toISOString(),
        escalated_reason: 'Le receveur a infirmé le paiement',
      })
      .eq('id', disputeId);

    // Alerte admin
    await supabase.rpc('fn_alert_admin', {
      p_reason: 'receiver_disconfirmed',
      p_summary: `Le receveur a infirmé le paiement (litige ${disputeId})`,
      p_dispute_id: disputeId,
      p_receiver_id: dispute.receiver_id,
      p_queue_kind: 'dispute_escalation',
      p_queue_priority: 7,
    });

    return {
      resolved: false,
      escalated: true,
      message: 'Votre réponse a été enregistrée. Un administrateur va examiner le dossier.',
    };
  }

  // partial → on laisse en attente
  return {
    resolved: false,
    message: 'Réponse partielle enregistrée. Complétez si nécessaire.',
  };
      }

// =====================================================================
// DÉCISION ADMIN — Résolution finale d'un litige
// =====================================================================

export async function adminResolveDispute(
  disputeId: string,
  adminAccountId: string,
  data: AdminDecisionInput
) {
  const supabase = createAdminClient() as any;

  // 1. Récupérer le litige
  const { data: dispute, error: dispErr } = await supabase
    .from('disputes')
    .select('id, status, payment_request_id, receiver_id, payout_recipient_id, case_type')
    .eq('id', disputeId)
    .single();

  if (dispErr || !dispute) throw new Error('Litige introuvable');

  if (['resolved', 'closed'].includes(dispute.status)) {
    throw new Error('Ce litige est déjà résolu ou clos');
  }

  // 2. Traitement selon le code de résolution
  switch (data.resolution_code) {
    case 'validated':
      // Forcer la validation du paiement
      if (dispute.payment_request_id) {
        await supabase
          .from('payment_requests')
          .update({
            status: 'validated',
            validated_at: new Date().toISOString(),
            verified_at: new Date().toISOString(),
          })
          .eq('id', dispute.payment_request_id);

        await logTimelineEvent(
          supabase,
          dispute.payment_request_id,
          'admin_validated',
          'admin',
          `Décision admin : paiement validé. ${data.resolution}`,
          { dispute_id: disputeId, admin_id: adminAccountId }
        );
      }
      break;

    case 'rejected':
      if (dispute.payment_request_id) {
        await supabase
          .from('payment_requests')
          .update({
            status: 'rejected',
            rejection_reason: data.resolution,
            verified_at: new Date().toISOString(),
          })
          .eq('id', dispute.payment_request_id);

        await logTimelineEvent(
          supabase,
          dispute.payment_request_id,
          'admin_rejected',
          'admin',
          `Décision admin : paiement rejeté. ${data.resolution}`,
          { dispute_id: disputeId, admin_id: adminAccountId }
        );
      }
      break;

    case 'suspended':
      // Suspendre le receveur
      await supabase.rpc('fn_suspend_receiver', {
        p_receiver_id: dispute.receiver_id,
        p_reason: data.resolution,
      });
      break;

    case 'complaint_filed':
      // Plainte officielle : on note dans le dossier
      // + on peut déclencher des actions externes plus tard
      break;

    case 'refund_not_applicable':
    case 'closed_no_action':
      // Simple clôture
      break;
  }

  // 3. Avertissement (compteur 3 → suspension auto)
  if (data.issue_warning && data.warning_reason) {
    await supabase.rpc('fn_add_receiver_warning', {
      p_receiver_id: dispute.receiver_id,
      p_dispute_id: disputeId,
      p_reason: data.warning_reason,
      p_issued_by: adminAccountId,
    });
  }

  // 4. Mettre à jour le litige
  const { error: updErr } = await supabase
    .from('disputes')
    .update({
      status: 'resolved',
      resolution: data.resolution,
      resolution_code: data.resolution_code,
      resolved_at: new Date().toISOString(),
      resolved_by: adminAccountId,
    })
    .eq('id', disputeId);

  if (updErr) throw new Error(`Erreur mise à jour litige : ${updErr.message}`);

  // 5. Log dans dispute_events
  await supabase.from('dispute_events').insert({
    dispute_id: disputeId,
    actor: 'admin',
    actor_id: adminAccountId,
    event_type: 'admin_resolved',
    payload: {
      resolution_code: data.resolution_code,
      resolution: data.resolution,
      suspended: data.suspend_receiver || false,
      warning_issued: data.issue_warning || false,
    },
  });

  return {
    resolved: true,
    dispute_id: disputeId,
    resolution_code: data.resolution_code,
  };
}

// =====================================================================
// FONCTIONS UTILITAIRES
// =====================================================================

/**
 * Récupère le détail complet d'un litige (pour l'admin ou l'agent IA)
 */
export async function getDisputeDetails(disputeId: string) {
  const supabase = createAdminClient() as any;

  const { data: dispute, error } = await supabase
    .from('disputes')
    .select(
      `*,
       payment_requests(id, reference, amount_expected, currency, status, validated_at,
         client_email, client_phone, transaction_id,
         offers(name),
         fund_receivers(id, display_name, emergency_phone, accounts(email, full_name))),
       dispute_events(id, actor, actor_id, event_type, payload, created_at),
       dispute_evidence(id, evidence_type, submitted_by, storage_path, consistency_check, submitted_at)`
    )
    .eq('id', disputeId)
    .single();

  if (error || !dispute) throw new Error('Litige introuvable');

  return dispute;
}

/**
 * Liste les litiges ouverts (pour la file admin)
 */
export async function listOpenDisputes(filters?: {
  status?: string;
  case_type?: string;
  assigned_admin?: string;
}) {
  const supabase = createAdminClient() as any;

  let query = supabase
    .from('disputes')
    .select(
      `id, case_type, status, opened_at, opened_by, escalated_at,
       receiver_deadline_at, complaint_eligible_at, assigned_admin,
       payment_requests(reference, amount_expected, currency),
       fund_receivers(display_name)`
    )
    .not('status', 'in', '(resolved,closed)')
    .order('opened_at', { ascending: false })
    .limit(100);

  if (filters?.status) query = query.eq('status', filters.status);
  if (filters?.case_type) query = query.eq('case_type', filters.case_type);
  if (filters?.assigned_admin) query = query.eq('assigned_admin', filters.assigned_admin);

  const { data, error } = await query;
  if (error) throw new Error(`Erreur listing litiges : ${error.message}`);
  return data || [];
}

/**
 * Compte les litiges par statut (pour le dashboard admin)
 */
export async function getDisputeStats() {
  const supabase = createAdminClient() as any;

  const { data } = await supabase
    .from('disputes')
    .select('status');

  const stats = {
    total: 0,
    opened: 0,
    awaiting_receiver: 0,
    awaiting_admin: 0,
    resolved: 0,
    escalated: 0,
  };

  for (const row of data || []) {
    stats.total += 1;
    if (row.status === 'opened') stats.opened += 1;
    else if (row.status === 'awaiting_receiver') stats.awaiting_receiver += 1;
    else if (row.status === 'awaiting_admin') stats.awaiting_admin += 1;
    else if (row.status === 'resolved') stats.resolved += 1;
    else if (row.status === 'escalated_no_contact') stats.escalated += 1;
  }

  return stats;
}

/**
 * Assigne un litige à un admin
 */
export async function assignDispute(disputeId: string, adminAccountId: string) {
  const supabase = createAdminClient() as any;

  const { error } = await supabase
    .from('disputes')
    .update({
      assigned_admin: adminAccountId,
      status: 'awaiting_admin',
    })
    .eq('id', disputeId)
    .not('status', 'in', '(resolved,closed)');

  if (error) throw new Error(`Erreur assignation : ${error.message}`);
  return true;
}
