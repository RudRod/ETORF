import { NextRequest } from 'next/server';
import { clientConfirmDeliverySchema } from '@/lib/api/schemas/delivery';
import { clientConfirmDelivery } from '@/lib/services/delivery-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { notifyDeliveryConcluded } from '@/lib/email/notify';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    const body = await req.json();
    const result = clientConfirmDeliverySchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    // Récupérer IP + user-agent pour audit
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      req.headers.get('x-real-ip') ||
      null;
    const userAgent = req.headers.get('user-agent') || null;

    const delivery = await clientConfirmDelivery(
      params.ref,
      result.data,
      ip,
      userAgent
    );

    // Si la transaction est maintenant conclue (les 2 parties ont confirmé),
    // on notifie les 2 parties
    if (delivery.delivery_concluded) {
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
        ? 'Réception confirmée. La transaction est maintenant conclue.'
        : 'Réception confirmée. En attente de la confirmation du receveur.',
      delivery: {
        confirmed: delivery.confirmed,
        delivery_concluded: delivery.delivery_concluded,
        conclusion_type: delivery.conclusion_type,
        concluded_at: delivery.concluded_at,
      },
    });
  } catch (error: any) {
    console.error('Erreur API Client Confirm Delivery:', error);
    // On renvoie 400 pour les erreurs de logique (email non correspondant, etc.)
    // et 500 pour les erreurs serveur
    const status = error.message?.includes('introuvable') ? 404 : 400;
    return apiError(error.message || 'Erreur interne', status);
  }
}
