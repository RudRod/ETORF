import { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  analyzeDispute,
  suggestResolution,
  generateReceiverEmail,
  analyzePayoutDispute,
} from '@/lib/ai/dispute-agent';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

const bodySchema = z.object({
  dispute_id: z.string().uuid('ID de litige invalide'),
  action: z.enum([
    'analyze',
    'suggest_resolution',
    'generate_email',
    'analyze_payout',
  ]),
  tone: z.enum(['formal', 'urgent']).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = bodySchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const { dispute_id, action, tone } = result.data;

    // ----------------------------------------------------------------
    // Authentification : soit admin, soit secret interne (cron/service)
    // ----------------------------------------------------------------
    const cronSecret = req.headers.get('x-cron-secret');
    const expectedCronSecret = process.env.CRON_SECRET;

    const isCronCall = cronSecret && cronSecret === expectedCronSecret;

    if (!isCronCall) {
      // Sinon on exige un admin authentifié
      const { user, errorResponse } = await getAuthenticatedUser();
      if (errorResponse) return errorResponse;

      if (user.role !== 'admin') {
        return apiError('Réservé aux administrateurs ETORF ou aux appels cron', 403);
      }
    }

    // ----------------------------------------------------------------
    // Routage selon l'action
    // ----------------------------------------------------------------
    switch (action) {
      case 'analyze': {
        const analysis = await analyzeDispute(dispute_id);
        return apiSuccess({
          action: 'analyze',
          dispute_id,
          analysis,
        });
      }

      case 'suggest_resolution': {
        const suggestion = await suggestResolution(dispute_id);
        return apiSuccess({
          action: 'suggest_resolution',
          dispute_id,
          suggestion,
        });
      }

      case 'generate_email': {
        const email = await generateReceiverEmail(dispute_id, tone || 'formal');
        return apiSuccess({
          action: 'generate_email',
          dispute_id,
          email,
        });
      }

      case 'analyze_payout': {
        const analysis = await analyzePayoutDispute(dispute_id);
        return apiSuccess({
          action: 'analyze_payout',
          dispute_id,
          analysis,
        });
      }

      default:
        return apiError('Action inconnue', 400);
    }
  } catch (error: any) {
    console.error('Erreur API Agent Dispute:', error);
    const isBusinessError =
      error.message?.includes('introuvable') ||
      error.message?.includes('Clé API manquante');

    return apiError(
      error.message || 'Erreur interne',
      isBusinessError ? 400 : 500
    );
  }
}
