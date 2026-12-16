import { NextRequest } from 'next/server';
import { setDeliveryMaxTimeSchema } from '@/lib/api/schemas/delivery';
import { setDeliveryMaxTime } from '@/lib/services/delivery-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

export async function POST(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = setDeliveryMaxTimeSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const data = await setDeliveryMaxTime(
      params.ref,
      user.account_id,
      result.data
    );

    return apiSuccess({
      message: `Temps max de livraison défini à ${result.data.delivery_max_time_hours}h`,
      delivery: {
        payment_request_id: data.payment_request_id,
        delivery_max_time_hours: data.delivery_max_time_hours,
        delivery_deadline_at: data.delivery_deadline_at,
      },
    });
  } catch (error: any) {
    console.error('Erreur API Set Delivery Max:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
