import { NextRequest } from 'next/server';
import { payoutCaseASchema } from '@/lib/api/schemas/dispute';
import { openPayoutCaseA } from '@/lib/services/dispute-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { enforceRateLimit } from '@/lib/security/rate-limit';

export async function POST(req: NextRequest) {
  try {
    // Rate limiting : 5 signalements / heure par IP
    const rateCheck = await enforceRateLimit(req, 'openDispute');
    if (!rateCheck.ok) return rateCheck.response;

    const body = await req.json();
    const result = payoutCaseASchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const dispute = await openPayoutCaseA(result.data);

    return apiSuccess(
      {
        message: dispute.message,
        dispute_id: dispute.dispute_id,
      },
      201
    );
  } catch (error: any) {
    console.error('Erreur API Payout Case A:', error);
    const isBusinessError =
      error.message?.includes('introuvable') ||
      error.message?.includes('déjà') ||
      error.message?.includes('payé');

    return apiError(
      error.message || 'Erreur interne',
      isBusinessError ? 400 : 500
    );
  }
}
