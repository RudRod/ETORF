import { NextRequest } from 'next/server';
import { z } from 'zod';
import { caseCSchema } from '@/lib/api/schemas/dispute';
import { openCaseC } from '@/lib/services/dispute-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { enforceRateLimit } from '@/lib/security/rate-limit';

// Le body étend caseCSchema avec receiver_id (la cible de la suspension)
const bodySchema = caseCSchema.extend({
  receiver_id: z.string().uuid('ID de receveur invalide'),
});

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    // Vérification admin
    if (user.role !== 'admin') {
      return apiError('Réservé aux administrateurs ETORF', 403);
    }

    // Rate limiting : 20 / heure (admin authentifié, moins sensible que les routes publiques)
    const rateCheck = await enforceRateLimit(req, 'default', `admin:${user.account_id}`);
    if (!rateCheck.ok) return rateCheck.response;

    const body = await req.json();
    const result = bodySchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const { receiver_id, ...caseData } = result.data;

    const dispute = await openCaseC(receiver_id, caseData);

    return apiSuccess(
      {
        message: dispute.message,
        dispute_id: dispute.dispute_id,
      },
      201
    );
  } catch (error: any) {
    console.error('Erreur API Case C:', error);
    const isBusinessError = error.message?.includes('introuvable');
    return apiError(error.message || 'Erreur interne', isBusinessError ? 404 : 500);
  }
}
