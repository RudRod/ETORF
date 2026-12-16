import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';

export async function GET(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    const supabase = createAdminClient() as any;

    const { data: pr, error } = await supabase
      .from('payment_requests')
      .select(
        `id, reference, amount_expected, currency, status, expires_at,
         offers(name, description),
         fund_receivers(display_name)`
      )
      .eq('reference', params.ref)
      .single();

    if (error || !pr) return apiError('Demande introuvable', 404);

    return apiSuccess({
      payment_request: {
        id: pr.id,
        reference: pr.reference,
        amount_expected: pr.amount_expected,
        currency: pr.currency,
        status: pr.status,
        expires_at: pr.expires_at,
        offer: {
          name: pr.offers?.name || 'Offre',
          description: pr.offers?.description || null,
        },
        receiver: {
          name: pr.fund_receivers?.display_name || 'Receveur',
        },
      },
    });
  } catch (error: any) {
    console.error('Erreur API Payment Request GET:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
