import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';

function maskEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const [local, domain] = email.split('@');
  if (!local || !domain) return null;
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local[0]}${'*'.repeat(Math.min(local.length - 1, 5))}@${domain}`;
}

export async function GET(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    const supabase = createAdminClient() as any;

    const { data: pr } = await supabase
      .from('payment_requests')
      .select(
        `id, reference, status, amount_expected, currency, created_at, validated_at, client_email,
         delivery_confirmation_required, delivery_max_time_hours, delivery_deadline_at,
         delivery_concluded_at, delivery_conclusion_type,
         receiver_delivery_confirmed_at, client_delivery_confirmed_at,
         offers(name),
         fund_receivers(display_name),
         receipts(receipt_number),
         delivery_confirmations(party, confirmed_at)`
      )
      .eq('reference', params.ref)
      .single();

    if (!pr) return apiError('Transaction introuvable', 404);

    const { data: timeline } = await supabase
      .from('transaction_timeline')
      .select('step, actor, message, created_at')
      .eq('payment_request_id', pr.id)
      .order('created_at', { ascending: true });

    const confirmations = (pr as any).delivery_confirmations || [];
    const receiverConfirmed = confirmations.some((c: any) => c.party === 'receiver');
    const clientConfirmed = confirmations.some((c: any) => c.party === 'client');

    let delivery = null;
    if (pr.delivery_confirmation_required) {
      delivery = {
        confirmation_required: true,
        max_time_hours: pr.delivery_max_time_hours,
        deadline_at: pr.delivery_deadline_at,
        concluded_at: pr.delivery_concluded_at,
        conclusion_type: pr.delivery_conclusion_type,
        receiver_confirmed: receiverConfirmed,
        receiver_confirmed_at:
          confirmations.find((c: any) => c.party === 'receiver')?.confirmed_at || null,
        client_confirmed: clientConfirmed,
        client_confirmed_at:
          confirmations.find((c: any) => c.party === 'client')?.confirmed_at || null,
      };
    }

    return apiSuccess({
      transaction: {
        type: 'payment',
        reference: pr.reference,
        status: pr.status,
        amount: Number(pr.amount_expected),
        currency: pr.currency,
        created_at: pr.created_at,
        validated_at: pr.validated_at,
        client_email: maskEmail(pr.client_email),
        receipt_number: (pr as any).receipts?.receipt_number || null,
        offer_name: (pr as any).offers?.name || null,
        receiver_name: (pr as any).fund_receivers?.display_name || null,
        delivery,
        timeline: timeline || [],
      },
    });
  } catch (error: any) {
    console.error('Erreur API Transaction:', error);
    return apiError('Erreur interne', 500);
  }
}
