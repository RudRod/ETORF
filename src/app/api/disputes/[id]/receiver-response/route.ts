import { NextRequest } from 'next/server';
import { receiverResponseSchema } from '@/lib/api/schemas/dispute';
import { submitReceiverResponse } from '@/lib/services/dispute-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = receiverResponseSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const response = await submitReceiverResponse(
      params.id,
      user.account_id,
      result.data
    );

    return apiSuccess({
      message: response.message,
      resolved: response.resolved,
      escalated: response.escalated || false,
    });
  } catch (error: any) {
    console.error('Erreur API Receiver Response:', error);
    const isAuthError =
      error.message?.includes('Non autorisé') ||
      error.message?.includes('introuvable');
    return apiError(
      error.message || 'Erreur interne',
      isAuthError ? 403 : 400
    );
  }
}
