import { NextRequest } from 'next/server';
import { confirmDeliverySchema } from '@/lib/api/schemas/delivery';
import { receiverConfirmDelivery } from '@/lib/services/delivery-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { notifyDeliveryConcluded } from '@/lib/email/notify';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json().catch(() => ({}));
    const result = confirmDeliverySchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    // Récupérer IP + user-agent pour audit
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      req.headers.get('x-real-ip') ||
      null;
    const userAgent = req.headers.get('user-agent') || null;

    const delivery = await receiverConfirmDelivery(
      params.ref,
      user.account_id,
      ip,
      userAgent,
      result.data
    );

    // Si la transaction est maintenant conclue (les 2 parties ont confirmé),
    // on notifie les 2 parties
    if (delivery.delivery_concluded) {
      // Récupérer le payment_request_id pour la notification
      const supabase = createAdminClient() as any;
      const { data: pr } = await supabase
        .from('payment_requests')
        .select('id')
        .eq('reference', params.ref)
        .single();

      if (pr) {
        notifyDeliveryConcluded(pr.id, 'both_confirmed').catch((err) =>
          console.error('Erreur notifyDeliveryConcluded (non bloquant):', err)
        );
      }
    }

    return apiSuccess({
      message: delivery.delivery_concluded
        ? 'Livraison confirmée. La transaction est maintenant conclue.'
        : 'Livraison confirmée. En attente de la confirmation du client.',
      delivery: {
        confirmed: delivery.confirmed,
        delivery_concluded: delivery.delivery_concluded,
        conclusion_type: delivery.conclusion_type,
        concluded_at: delivery.concluded_at,
      },
    });
  } catch (error: any) {
    console.error('Erreur API Confirm Delivery:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
