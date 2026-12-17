import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const supabase = createAdminClient() as any;

    // 1. Récupérer les receivers du compte
    const { data: receivers } = await supabase
      .from('fund_receivers')
      .select('id')
      .eq('account_id', user.account_id);

    const receiverIds = (receivers || []).map((r: any) => r.id);
    if (receiverIds.length === 0) {
      return apiSuccess({ requests: [] });
    }

    // 2. Récupérer les demandes en attente de confirmation
    const { data: requests, error } = await supabase
      .from('payment_requests')
      .select(
        `id, reference, amount_expected, currency, status, created_at, submitted_at,
         client_operator, client_phone, transaction_id,
         delivery_confirmation_required,
         offers(name, delivery_type, delivery_mechanism, delivery_interval_hours),
         fund_receivers(display_name)`
      )
      .in('receiver_id', receiverIds)
      .in('status', ['paid_pending_verif', 'verifying', 'pending_manual'])
      .order('submitted_at', { ascending: false })
      .limit(100);

    if (error) {
      console.error('Erreur API Android Pending:', error);
      return apiError(error.message, 500);
    }

    // 3. Normaliser pour l'app Android
    const normalized = (requests || []).map((pr: any) => {
      const offer = pr.offers;
      const isManual =
        pr.delivery_confirmation_required ||
        (offer?.delivery_type === 'after_payment' && offer?.delivery_mechanism === 'manual');

      return {
        id: pr.id,
        reference: pr.reference,
        amount_expected: Number(pr.amount_expected),
        currency: pr.currency,
        status: pr.status,
        created_at: pr.created_at,
        submitted_at: pr.submitted_at,
        client_operator: pr.client_operator,
        client_phone: pr.client_phone,
        transaction_id: pr.transaction_id,
        offer_name: offer?.name || 'Offre',
        offer_delivery_type: offer?.delivery_type || null,
        offer_delivery_mechanism: offer?.delivery_mechanism || null,
        delivery_interval_hours: offer?.delivery_interval_hours || null,
        delivery_confirmation_required: isManual,
        receiver_name: (pr as any).fund_receivers?.display_name || 'Receveur',
      };
    });

    return apiSuccess({ requests: normalized });
  } catch (error: any) {
    console.error('Erreur API Android Pending:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
