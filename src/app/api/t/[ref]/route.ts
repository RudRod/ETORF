import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';

export async function GET(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    const supabase = createAdminClient() as any;

    // 1. Chercher dans payment_requests
    const { data: pr } = await supabase
      .from('payment_requests')
      .select(
        `id, reference, status, amount_expected, currency, created_at, validated_at,
         offers(name),
         fund_receivers(display_name),
         receipts(receipt_number)`
      )
      .eq('reference', params.ref)
      .single();

    if (pr) {
      // Timeline des payment_requests
      const { data: timeline } = await supabase
        .from('transaction_timeline')
        .select('step, actor, message, created_at')
        .eq('payment_request_id', pr.id)
        .order('created_at', { ascending: true });

      return apiSuccess({
        transaction: {
          type: 'payment',
          reference: pr.reference,
          status: pr.status,
          amount: Number(pr.amount_expected),
          currency: pr.currency,
          created_at: pr.created_at,
          validated_at: pr.validated_at,
          receipt_number: pr.receipts?.receipt_number || null,
          offer_name: pr.offers?.name || null,
          receiver_name: pr.fund_receivers?.display_name || null,
          timeline: timeline || [],
        },
      });
    }

    // 2. Si non trouvé dans payment_requests, chercher par référence dans payout_recipients
    // (mais dans notre flux, les payout passent par payment_requests aussi)
    return apiError('Transaction introuvable', 404);
  } catch (error: any) {
    console.error('Erreur API Transaction:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
