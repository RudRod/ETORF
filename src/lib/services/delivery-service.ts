import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  SetDeliveryMaxTimeInput,
  ConfirmDeliveryInput,
  ClientConfirmDeliveryInput,
} from '@/lib/api/schemas/delivery';

// =====================================================================
// 1. Définir le temps max de livraison (receveur, après validation)
// =====================================================================

export async function setDeliveryMaxTime(
  reference: string,
  receiverAccountId: string,
  data: SetDeliveryMaxTimeInput
) {
  const supabase = createAdminClient() as any;

  // 1. Retrouver la demande
  const { data: pr, error: prErr } = await supabase
    .from('payment_requests')
    .select(
      'id, status, delivery_confirmation_required, delivery_deadline_at, receiver_id, fund_receivers(account_id)'
    )
    .eq('reference', reference)
    .single();

  if (prErr || !pr) throw new Error('Demande introuvable');

  // 2. Vérifier la propriété
  if ((pr as any).fund_receivers.account_id !== receiverAccountId) {
    throw new Error('Non autorisé');
  }

  // 3. Vérifier que la confirmation de livraison est requise
  if (!pr.delivery_confirmation_required) {
    throw new Error('Confirmation de livraison non requise pour cette demande');
  }

  // 4. Vérifier le statut
  if (pr.status !== 'validated') {
    throw new Error(`Statut incompatible : ${pr.status} (attendu : validated)`);
  }

  // 5. Vérifier qu'on n'a pas déjà fixé le temps max
  if (pr.delivery_deadline_at) {
    throw new Error('Le temps max de livraison est déjà défini');
  }

  // 6. Appeler la fonction SQL
  const { data: deadline, error: rpcErr } = await supabase.rpc(
    'fn_set_delivery_max_time',
    {
      p_request_id: pr.id,
      p_hours: data.delivery_max_time_hours,
    }
  );

  if (rpcErr) throw new Error(`Erreur définition temps max : ${rpcErr.message}`);

  return {
    payment_request_id: pr.id,
    delivery_max_time_hours: data.delivery_max_time_hours,
    delivery_deadline_at: deadline,
  };
}

// =====================================================================
// 2. Le receveur confirme la livraison effective
// =====================================================================

export async function receiverConfirmDelivery(
  reference: string,
  receiverAccountId: string,
  ip: string | null,
  userAgent: string | null,
  data: ConfirmDeliveryInput
) {
  const supabase = createAdminClient() as any;

  const { data: pr, error: prErr } = await supabase
    .from('payment_requests')
    .select(
      'id, status, delivery_confirmation_required, delivery_concluded_at, receiver_id, fund_receivers(account_id)'
    )
    .eq('reference', reference)
    .single();

  if (prErr || !pr) throw new Error('Demande introuvable');

  if ((pr as any).fund_receivers.account_id !== receiverAccountId) {
    throw new Error('Non autorisé');
  }

  if (!pr.delivery_confirmation_required) {
    throw new Error('Confirmation de livraison non requise');
  }

  if (pr.status !== 'validated') {
    throw new Error('Le paiement doit être validé avant la confirmation');
  }

  if (pr.delivery_concluded_at) {
    throw new Error('La transaction est déjà conclue');
  }

  const { error: rpcErr } = await supabase.rpc('fn_confirm_delivery', {
    p_request_id: pr.id,
    p_party: 'receiver',
    p_ip: ip,
    p_user_agent: userAgent,
    p_note: data.note || null,
  });

  if (rpcErr) throw new Error(`Erreur confirmation : ${rpcErr.message}`);

  // Vérifier si la transaction est maintenant conclue
  const { data: updated } = await supabase
    .from('payment_requests')
    .select('delivery_concluded_at, delivery_conclusion_type')
    .eq('id', pr.id)
    .single();

  return {
    confirmed: true,
    delivery_concluded: !!(updated as any)?.delivery_concluded_at,
    conclusion_type: (updated as any)?.delivery_conclusion_type || null,
    concluded_at: (updated as any)?.delivery_concluded_at || null,
  };
}

// =====================================================================
// 3. Le client confirme la réception (public, sans auth)
// =====================================================================

export async function clientConfirmDelivery(
  reference: string,
  data: ClientConfirmDeliveryInput,
  ip: string | null,
  userAgent: string | null
) {
  const supabase = createAdminClient() as any;

  const { data: pr, error: prErr } = await supabase
    .from('payment_requests')
    .select(
      'id, status, delivery_confirmation_required, delivery_concluded_at, client_email'
    )
    .eq('reference', reference)
    .single();

  if (prErr || !pr) throw new Error('Demande introuvable');

  if (!pr.delivery_confirmation_required) {
    throw new Error('Confirmation de livraison non requise');
  }

  if (pr.status !== 'validated') {
    throw new Error('Le paiement doit être validé avant la confirmation');
  }

  if (pr.delivery_concluded_at) {
    throw new Error('La transaction est déjà conclue');
  }

  // ⚠️ Sécurité : vérifier que l'email fourni correspond au client_email
  if (!pr.client_email) {
    throw new Error(
      'Aucun email client enregistré. Contactez le receveur pour finaliser.'
    );
  }

  if (pr.client_email.toLowerCase() !== data.client_email.toLowerCase()) {
    throw new Error('Email non correspondant à cette transaction');
  }

  const { error: rpcErr } = await supabase.rpc('fn_confirm_delivery', {
    p_request_id: pr.id,
    p_party: 'client',
    p_ip: ip,
    p_user_agent: userAgent,
    p_note: data.note || null,
  });

  if (rpcErr) throw new Error(`Erreur confirmation : ${rpcErr.message}`);

  // Vérifier si la transaction est maintenant conclue
  const { data: updated } = await supabase
    .from('payment_requests')
    .select('delivery_concluded_at, delivery_conclusion_type')
    .eq('id', pr.id)
    .single();

  return {
    confirmed: true,
    delivery_concluded: !!(updated as any)?.delivery_concluded_at,
    conclusion_type: (updated as any)?.delivery_conclusion_type || null,
    concluded_at: (updated as any)?.delivery_concluded_at || null,
  };
}

// =====================================================================
// 4. État complet de la livraison (pour UI / API GET)
// =====================================================================

export async function getDeliveryState(reference: string) {
  const supabase = createAdminClient() as any;

  const { data: pr, error: prErr } = await supabase
    .from('payment_requests')
    .select(
      `id, reference, status, amount_expected, currency, client_email,
       delivery_confirmation_required, delivery_max_time_hours, delivery_deadline_at,
       delivery_concluded_at, delivery_conclusion_type,
       validated_at,
       offers(name, delivery_type, delivery_mechanism, delivery_interval_hours, delivery_details),
       fund_receivers(display_name),
       delivery_confirmations(party, confirmed_at)`
    )
    .eq('reference', reference)
    .single();

  if (prErr || !pr) throw new Error('Demande introuvable');

  const confirmations = (pr as any).delivery_confirmations || [];
  const receiverConfirmed = confirmations.some((c: any) => c.party === 'receiver');
  const clientConfirmed = confirmations.some((c: any) => c.party === 'client');

  return {
    id: pr.id,
    reference: pr.reference,
    status: pr.status,
    amount: Number(pr.amount_expected),
    currency: pr.currency,
    client_email: pr.client_email,
    validated_at: pr.validated_at,
    offer: {
      name: (pr as any).offers?.name || 'Offre',
      delivery_type: (pr as any).offers?.delivery_type,
      delivery_mechanism: (pr as any).offers?.delivery_mechanism,
      delivery_interval_hours: (pr as any).offers?.delivery_interval_hours,
      delivery_details: (pr as any).offers?.delivery_details,
    },
    receiver: {
      name: (pr as any).fund_receivers?.display_name,
    },
    delivery: {
      confirmation_required: pr.delivery_confirmation_required,
      max_time_hours: pr.delivery_max_time_hours,
      deadline_at: pr.delivery_deadline_at,
      concluded_at: pr.delivery_concluded_at,
      conclusion_type: pr.delivery_conclusion_type,
      receiver_confirmed: receiverConfirmed,
      receiver_confirmed_at: confirmations.find((c: any) => c.party === 'receiver')?.confirmed_at || null,
      client_confirmed: clientConfirmed,
      client_confirmed_at: confirmations.find((c: any) => c.party === 'client')?.confirmed_at || null,
    },
  };
}

// =====================================================================
// 5. Vérifier si une transaction est conclue (utilitaire)
// =====================================================================

export async function isDeliveryConcluded(paymentRequestId: string): Promise<boolean> {
  const supabase = createAdminClient() as any;

  const { data } = await supabase
    .from('payment_requests')
    .select('delivery_concluded_at, delivery_confirmation_required, status')
    .eq('id', paymentRequestId)
    .single();

  if (!data) return false;

  // Si pas de confirmation requise et statut = validated → considérée conclue
  if (!data.delivery_confirmation_required && data.status === 'validated') {
    return true;
  }

  return !!data.delivery_concluded_at;
      }
