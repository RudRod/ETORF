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
      return apiSuccess({ need_max_time: [], to_confirm: [] });
    }

    // 2. Livraisons à préciser (temps max non défini)
    const { data: needMaxRows } = await supabase
      .from('payment_requests')
      .select(
        `id, reference, amount_expected, currency, validated_at,
         offers(name, delivery_interval_hours),
         fund_receivers(display_name)`
      )
      .in('receiver_id', receiverIds)
      .eq('status', 'validated')
      .eq('delivery_confirmation_required', true)
      .is('delivery_max_time_hours', null)
      .order('validated_at', { ascending: false })
      .limit(100);

    const needMax = (needMaxRows || []).map((pr: any) => ({
      id: pr.id,
      reference: pr.reference,
      amount_expected: Number(pr.amount_expected),
      currency: pr.currency,
      validated_at: pr.validated_at,
      offer_name: pr.offers?.name || 'Offre',
      delivery_interval_hours: pr.offers?.delivery_interval_hours || null,
      receiver_name: (pr as any).fund_receivers?.display_name || 'Receveur',
    }));

    // 3. Livraisons à confirmer (deadline fixée, receveur n'a pas confirmé)
    const { data: toConfirmRows } = await supabase
      .from('payment_requests')
      .select(
        `id, reference, amount_expected, currency, validated_at,
         delivery_max_time_hours, delivery_deadline_at,
         client_email,
         offers(name),
         fund_receivers(display_name),
         delivery_confirmations(party, confirmed_at)`
      )
      .in('receiver_id', receiverIds)
      .eq('status', 'validated')
      .eq('delivery_confirmation_required', true)
      .not('delivery_max_time_hours', 'is', null)
      .is('delivery_concluded_at', null)
      .order('delivery_deadline_at', { ascending: true })
      .limit(100);

    const toConfirm = (toConfirmRows || [])
      .filter((pr: any) => {
        const confirmations = pr.delivery_confirmations || [];
        return !confirmations.some((c: any) => c.party === 'receiver');
      })
      .map((pr: any) => {
        const confirmations = pr.delivery_confirmations || [];
        const clientConfirmed = confirmations.some((c: any) => c.party === 'client');

        return {
          id: pr.id,
          reference: pr.reference,
          amount_expected: Number(pr.amount_expected),
          currency: pr.currency,
          validated_at: pr.validated_at,
          delivery_max_time_hours: pr.delivery_max_time_hours,
          delivery_deadline_at: pr.delivery_deadline_at,
          client_confirmed: clientConfirmed,
          offer_name: pr.offers?.name || 'Offre',
          receiver_name: (pr as any).fund_receivers?.display_name || 'Receveur',
        };
      });

    return apiSuccess({
      need_max_time: needMax,
      to_confirm: toConfirm,
    });
  } catch (error: any) {
    console.error('Erreur API Android Deliveries:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
