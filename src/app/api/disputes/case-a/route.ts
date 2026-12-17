import { NextRequest } from 'next/server';
import { caseASchema } from '@/lib/api/schemas/dispute';
import { openCaseA } from '@/lib/services/dispute-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = caseASchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    // Vérification de sécurité : l'email fourni doit correspondre au client_email
    const supabase = createAdminClient() as any;
    const { data: pr } = await supabase
      .from('payment_requests')
      .select('client_email, submitted_at, created_at')
      .eq('reference', result.data.reference)
      .single();

    if (!pr) return apiError('Transaction introuvable', 404);

    // Si client_email est enregistré, on vérifie la correspondance
    if (pr.client_email && pr.client_email.toLowerCase() !== result.data.client_email.toLowerCase()) {
      return apiError('Email non correspondant à cette transaction', 403);
    }

    // Si pas d'email enregistré (cas rare), on autorise quand même (le client peut ne pas avoir renseigné son email au moment du paiement)
    const dispute = await openCaseA(result.data);

    return apiSuccess(
      {
        message: dispute.message,
        dispute_id: dispute.dispute_id,
        receiver_deadline_at: dispute.receiver_deadline_at,
      },
      201
    );
  } catch (error: any) {
    console.error('Erreur API Case A:', error);
    // Les erreurs métier (délai dépassé, déjà ouvert, etc.) → 400
    // Les erreurs internes → 500
    const isBusinessError =
      error.message?.includes('délai') ||
      error.message?.includes('déjà') ||
      error.message?.includes('expirée') ||
      error.message?.includes('validée');

    return apiError(error.message || 'Erreur interne', isBusinessError ? 400 : 500);
  }
}
