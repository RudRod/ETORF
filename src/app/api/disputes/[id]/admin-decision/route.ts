import { NextRequest } from 'next/server';
import { adminDecisionSchema } from '@/lib/api/schemas/dispute';
import { adminResolveDispute } from '@/lib/services/dispute-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    // Vérification admin obligatoire
    if (user.role !== 'admin') {
      return apiError('Réservé aux administrateurs ETORF', 403);
    }

    const body = await req.json();
    const result = adminDecisionSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const resolution = await adminResolveDispute(
      params.id,
      user.account_id,
      result.data
    );

    return apiSuccess({
      message: 'Litige résolu',
      dispute_id: resolution.dispute_id,
      resolution_code: resolution.resolution_code,
    });
  } catch (error: any) {
    console.error('Erreur API Admin Decision:', error);
    const isBusinessError =
      error.message?.includes('introuvable') ||
      error.message?.includes('déjà');
    return apiError(
      error.message || 'Erreur interne',
      isBusinessError ? 400 : 500
    );
  }
}
