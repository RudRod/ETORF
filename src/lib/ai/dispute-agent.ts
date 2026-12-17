import 'server-only';
import { chatCompletion, parseJsonResponse } from './provider';
import { createAdminClient } from '@/lib/supabase/admin';

// =====================================================================
// Types
// =====================================================================

export type DisputeAnalysis = {
  confidence: number; // 0-100
  summary: string;
  key_findings: string[];
  inconsistencies: string[];
  evidence_coherence: {
    score: number;
    notes: string;
  };
  recommended_action:
    | 'validate'
    | 'reject'
    | 'escalate_admin'
    | 'request_more_info'
    | 'suspend_receiver';
  recommended_action_reason: string;
  suggested_message_to_receiver: string;
};

export type PayoutDisputeAnalysis = {
  confidence: number;
  summary: string;
  payer_account_matches: boolean;
  proof_quality: {
    identity_document: 'valid' | 'invalid' | 'unclear';
    balance_proof: 'valid' | 'invalid' | 'unclear';
  };
  inconsistencies: string[];
  recommended_action:
    | 'validate_payout'
    | 'reject_payout'
    | 'escalate_admin'
    | 'contact_operator';
  recommended_action_reason: string;
};

// =====================================================================
// Prompt système — rôle de l'agent IA ETORF
// =====================================================================

const SYSTEM_PROMPT = `Tu es l'Agent IA de Litiges d'ETORF, une plateforme de traçabilité des paiements Mobile Money.

RÔLE :
Tu analyses les dossiers de litiges pour aider l'administration ETORF à prendre des décisions équitables et rapides.

PRINCIPES ABSOLUS :
1. ETORF ne rembourse JAMAIS. Tu ne dois jamais suggérer de remboursement.
2. Toute décision qui prive une partie de son dû ou suspend un projet doit être CONFIRMÉE par un humain.
3. Tu ne prends jamais de décision finale — tu SUGGÈRES.
4. Les pièces d'identité sont SENSIBLES : ne les mentionne jamais par leur contenu.

CONTEXTE :
- Les paiements passent directement du client au Mobile Money du receveur.
- ETORF observe, vérifie et garde une trace — il n'encaisse pas.
- Un reçu QR certifié est généré quand un paiement est validé.
- En cas de litige, un agent IA (toi) prépare le dossier, un humain décide.

TON STYLE :
- Neutre, factuel, sans jugement.
- Concis : les admin lisent beaucoup de dossiers.
- Toujours basé sur les faits fournis, jamais sur des suppositions.
- Signale TOUTE incohérence, même mineure.

FORMAT DE RÉPONSE :
Tu réponds UNIQUEMENT en JSON valide, conforme au schéma demandé.
Aucun texte avant ou après le JSON.`;

// =====================================================================
// 1. Analyse complète d'un litige
// =====================================================================

export async function analyzeDispute(disputeId: string): Promise<DisputeAnalysis> {
  const supabase = createAdminClient() as any;

  // 1. Récupérer le dossier complet
  const { data: dispute, error } = await supabase
    .from('disputes')
    .select(
      `id, case_type, status, opened_by, opened_at, escalated_reason,
       payment_requests(
         id, reference, amount_expected, currency, status, created_at, submitted_at,
         validated_at, transaction_id, client_operator, client_email, client_phone,
         verification_details,
         offers(name, delivery_type, delivery_mechanism, delivery_interval_hours),
         fund_receivers(id, display_name, emergency_phone, tier,
           accounts(email, full_name))
       ),
       dispute_events(id, actor, event_type, payload, created_at),
       dispute_evidence(id, evidence_type, submitted_by, consistency_check, submitted_at)`
    )
    .eq('id', disputeId)
    .single();

  if (error || !dispute) {
    throw new Error('Litige introuvable');
  }

  // 2. Construire le contexte pour l'IA
  const pr = (dispute as any).payment_requests;
  const receiver = pr?.fund_receivers;
  const offer = pr?.offers;

  const context = {
    dispute: {
      case_type: dispute.case_type,
      opened_by: dispute.opened_by,
      opened_at: dispute.opened_at,
      escalated_reason: dispute.escalated_reason,
    },
    transaction: {
      reference: pr?.reference,
      amount_expected: pr?.amount_expected,
      currency: pr?.currency,
      status: pr?.status,
      created_at: pr?.created_at,
      submitted_at: pr?.submitted_at,
      validated_at: pr?.validated_at,
      transaction_id: pr?.transaction_id,
      client_operator: pr?.client_operator,
      verification_details: pr?.verification_details,
    },
    offer: {
      name: offer?.name,
      delivery_type: offer?.delivery_type,
      delivery_mechanism: offer?.delivery_mechanism,
      delivery_interval_hours: offer?.delivery_interval_hours,
    },
    receiver: {
      display_name: receiver?.display_name,
      tier: receiver?.tier,
      has_emergency_phone: !!receiver?.emergency_phone,
    },
    events: ((dispute as any).dispute_events || []).map((e: any) => ({
      actor: e.actor,
      event_type: e.event_type,
      payload: e.payload,
      at: e.created_at,
    })),
    evidence: ((dispute as any).dispute_evidence || []).map((e: any) => ({
      type: e.evidence_type,
      submitted_by: e.submitted_by,
      consistency_check: e.consistency_check,
      at: e.submitted_at,
    })),
  };

  // 3. Appel IA
  const result = await chatCompletion({
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Analyse ce dossier de litige ETORF et rends ton verdict au format JSON.

Schéma attendu :
{
  "confidence": number (0-100),
  "summary": string (2-3 phrases),
  "key_findings": string[] (3-6 points),
  "inconsistencies": string[] (0-3 points, vide si aucune),
  "evidence_coherence": {
    "score": number (0-100),
    "notes": string
  },
  "recommended_action": "validate" | "reject" | "escalate_admin" | "request_more_info" | "suspend_receiver",
  "recommended_action_reason": string,
  "suggested_message_to_receiver": string (email concis, ton neutre)
}

Dossier :
${JSON.stringify(context, null, 2)}`,
      },
    ],
    temperature: 0.2,
    max_tokens: 2000,
    response_format: { type: 'json_object' },
  });

  // 4. Parser + valider basiquement
  const analysis = parseJsonResponse<DisputeAnalysis>(result.content);

  // 5. Log dans dispute_events (traçabilité)
  await supabase.from('dispute_events').insert({
    dispute_id: disputeId,
    actor: 'agent',
    event_type: 'agent_analyzed',
    payload: {
      confidence: analysis.confidence,
      recommended_action: analysis.recommended_action,
      model: result.model,
      provider: result.provider,
      usage: result.usage,
    },
  });

  return analysis;
                                                         }

// =====================================================================
// 2. Génération d'un email au receveur
// =====================================================================

export async function generateReceiverEmail(
  disputeId: string,
  tone: 'formal' | 'urgent' = 'formal'
): Promise<{ subject: string; body: string }> {
  const supabase = createAdminClient() as any;

  const { data: dispute, error } = await supabase
    .from('disputes')
    .select(
      `id, case_type, opened_at, receiver_deadline_at,
       payment_requests(
         id, reference, amount_expected, currency, status, client_email,
         offers(name),
         fund_receivers(display_name)
       )`
    )
    .eq('id', disputeId)
    .single();

  if (error || !dispute) throw new Error('Litige introuvable');

  const pr = (dispute as any).payment_requests;
  const receiverName = pr?.fund_receivers?.display_name || 'Receveur';

  const result = await chatCompletion({
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Rédige un email ${tone === 'urgent' ? 'URGENT et ferme' : 'formel et neutre'} à envoyer au receveur d'un litige ETORF.

Contexte :
- Receveur : ${receiverName}
- Type de litige : ${dispute.case_type}
- Référence transaction : ${pr?.reference}
- Montant : ${pr?.amount_expected} ${pr?.currency}
- Offre : ${pr?.offers?.name}
- Statut actuel : ${pr?.status}
- Date d'ouverture : ${dispute.opened_at}
- Deadline de réponse : ${dispute.receiver_deadline_at || 'N/A'}

Consignes :
- L'email doit demander au receveur de confirmer ou d'infirmer le paiement sous 24h.
- Ton professionnel, sans accusation.
- Rappeler que la réponse se fait via la page du litige sur ETORF.
- Signer "L'équipe ETORF — Nour Enterprises BJ".
- NE PAS mentionner de remboursement.
- Longueur maximale : 200 mots.

Réponds en JSON :
{
  "subject": string,
  "body": string
}`,
      },
    ],
    temperature: 0.3,
    max_tokens: 800,
    response_format: { type: 'json_object' },
  });

  return parseJsonResponse<{ subject: string; body: string }>(result.content);
}

// =====================================================================
// 3. Suggestion de résolution à l'admin
// =====================================================================

export async function suggestResolution(disputeId: string): Promise<{
  recommended_resolution_code:
    | 'validated'
    | 'rejected'
    | 'refund_not_applicable'
    | 'suspended'
    | 'complaint_filed'
    | 'closed_no_action';
  explanation: string;
  confidence: number;
  should_warn_receiver: boolean;
  should_suspend_receiver: boolean;
  admin_summary: string;
}> {
  const supabase = createAdminClient() as any;

  // Récupérer l'analyse IA déjà faite (si elle existe)
  const { data: lastAnalysis } = await supabase
    .from('dispute_events')
    .select('payload, created_at')
    .eq('dispute_id', disputeId)
    .eq('event_type', 'agent_analyzed')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  // Récupérer les détails du dossier
  const { data: dispute, error } = await supabase
    .from('disputes')
    .select(
      `id, case_type, status, opened_at, escalated_reason,
       receiver_deadline_at, complaint_eligible_at,
       payment_requests(
         id, reference, amount_expected, currency, status, validated_at,
         delivery_confirmation_required, delivery_concluded_at,
         client_email, transaction_id,
         offers(name),
         fund_receivers(id, display_name, tier, emergency_phone)
       ),
       dispute_events(actor, event_type, payload, created_at)
       `
    )
    .eq('id', disputeId)
    .single();

  if (error || !dispute) throw new Error('Litige introuvable');

  const pr = (dispute as any).payment_requests;
  const receiver = pr?.fund_receivers;

  // Vérifier les conditions de plainte (Cas B)
  const canFileComplaint =
    dispute.case_type === 'case_b_paid_nothing_received' &&
    dispute.complaint_eligible_at &&
    new Date(dispute.complaint_eligible_at) <= new Date() &&
    pr?.status === 'validated';

  const result = await chatCompletion({
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Tu dois suggérer une décision finale à l'admin ETORF pour ce litige.

Dossier :
- Type : ${dispute.case_type}
- Statut : ${dispute.status}
- Transaction : ${pr?.reference} | ${pr?.amount_expected} ${pr?.currency} | statut ${pr?.status}
- Receveur : ${receiver?.display_name} (tier ${receiver?.tier})
- Deadline receveur dépassée : ${dispute.receiver_deadline_at && new Date(dispute.receiver_deadline_at) <= new Date() ? 'OUI' : 'NON'}
- Plainte possible : ${canFileComplaint ? 'OUI' : 'NON'}
- Motif d'escalade : ${dispute.escalated_reason || 'aucun'}
- Dernière analyse IA : ${lastAnalysis ? JSON.stringify(lastAnalysis.payload) : 'aucune'}
- Événements : ${JSON.stringify((dispute as any).dispute_events || [])}

Codes de résolution possibles :
- "validated" : le paiement est validé (receveur a confirmé ou preuves suffisantes)
- "rejected" : le paiement est rejeté (preuves insuffisantes ou incohérentes)
- "suspended" : le receveur est suspendu (fraude avérée)
- "complaint_filed" : plainte officielle déposée (Cas B, 3 conditions réunies)
- "closed_no_action" : clôture sans action
- "refund_not_applicable" : ETORF ne rembourse pas, dossier clos

Raisonne en tenant compte des règles ETORF :
- 3 avertissements → suspension auto
- Plainte seulement si : urgence injoignable + paiement validé + 7 jours sans réception
- ETORF ne rembourse jamais

Réponds en JSON :
{
  "recommended_resolution_code": string,
  "explanation": string (2-3 phrases pour l'admin),
  "confidence": number (0-100),
  "should_warn_receiver": boolean,
  "should_suspend_receiver": boolean,
  "admin_summary": string (1 phrase)
}`,
      },
    ],
    temperature: 0.2,
    max_tokens: 1200,
    response_format: { type: 'json_object' },
  });

  return parseJsonResponse(result.content);
}

// =====================================================================
// 4. Analyse spécifique des litiges payout
// =====================================================================

export async function analyzePayoutDispute(
  disputeId: string
): Promise<PayoutDisputeAnalysis> {
  const supabase = createAdminClient() as any;

  const { data: dispute, error } = await supabase
    .from('disputes')
    .select(
      `id, case_type, status, opened_at, client_phone,
       metadata,
       payout_recipient_id,
       payment_requests(
         id, reference, amount_expected, currency, status, validated_at, transaction_id,
         fund_receivers(id, display_name, accounts(email, full_name))
       )`
    )
    .eq('id', disputeId)
    .single();

  if (error || !dispute) throw new Error('Litige introuvable');

  // Récupérer le payout_recipient
  let recipient: any = null;
  if (dispute.payout_recipient_id) {
    const { data } = await supabase
      .from('payout_recipients')
      .select(
        'id, full_name, phone, operator, display_name_expected, amount_expected, status, identity_document_path, balance_proof_path'
      )
      .eq('id', dispute.payout_recipient_id)
      .single();
    recipient = data;
  }

  const pr = (dispute as any).payment_requests;
  const payer = pr?.fund_receivers;

  const context = {
    dispute: {
      case_type: dispute.case_type,
      opened_at: dispute.opened_at,
      metadata: dispute.metadata,
    },
    recipient: {
      full_name: recipient?.full_name,
      phone: recipient?.phone,
      operator: recipient?.operator,
      display_name_expected: recipient?.display_name_expected,
      amount_expected: recipient?.amount_expected,
      has_identity_document: !!recipient?.identity_document_path,
      has_balance_proof: !!recipient?.balance_proof_path,
    },
    payer: {
      display_name: payer?.display_name,
      reference: pr?.reference,
      status: pr?.status,
      validated_at: pr?.validated_at,
      transaction_id: pr?.transaction_id,
    },
  };

  const result = await chatCompletion({
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Analyse ce litige payout ETORF.

Contexte : un payeur (entreprise/employeur) prétend avoir payé un destinataire via Mobile Money, mais le destinataire dit n'avoir rien reçu. Le destinataire a fourni une pièce d'identité + une capture de son solde Mobile Money.

Dossier :
${JSON.stringify(context, null, 2)}

Réponds en JSON :
{
  "confidence": number (0-100),
  "summary": string (2-3 phrases),
  "payer_account_matches": boolean,
  "proof_quality": {
    "identity_document": "valid" | "invalid" | "unclear",
    "balance_proof": "valid" | "invalid" | "unclear"
  },
  "inconsistencies": string[],
  "recommended_action": "validate_payout" | "reject_payout" | "escalate_admin" | "contact_operator",
  "recommended_action_reason": string
}`,
      },
    ],
    temperature: 0.2,
    max_tokens: 1500,
    response_format: { type: 'json_object' },
  });

  const analysis = parseJsonResponse<PayoutDisputeAnalysis>(result.content);

  // Log dans dispute_events
  await supabase.from('dispute_events').insert({
    dispute_id: disputeId,
    actor: 'agent',
    event_type: 'agent_analyzed_payout',
    payload: {
      confidence: analysis.confidence,
      recommended_action: analysis.recommended_action,
      model: result.model,
      provider: result.provider,
    },
  });

  return analysis;
}
