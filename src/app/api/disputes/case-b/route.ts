import { NextRequest } from 'next/server';
import { caseBSchema } from '@/lib/api/schemas/dispute';
import { openCaseB } from '@/lib/services/dispute-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = caseBSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    // Vérification de sécurité : email doit correspondre au client_email
    const supabase = createAdminClient() as any;
    const { data: pr } = await supabase
      .from('payment_requests')
      .select('client_email, status, validated_at')
      .eq('reference', result.data.reference)
      .single();

    if (!pr) return apiError('Transaction introuvable', 404);

    // Vérifier que le paiement est bien validé (sinon → Cas A)
    if (pr.status !== 'validated') {
      return apiError(
        'Ce paiement n\'est pas encore validé. Utilisez le Cas A si vous avez déjà payé.',
        400
      );
    }

    // Vérifier l'email
    if (pr.client_email && pr.client_email.toLowerCase() !== result.data.client_email.toLowerCase()) {
      return apiError('Email non correspondant à cette transaction', 403);
    }

    const dispute = await openCaseB(result.data);

    return apiSuccess(
      {
        message: dispute.message,
        dispute_id: dispute.dispute_id,
        receiver_deadline_at: dispute.receiver_deadline_at,
        complaint_eligible_at: dispute.complaint_eligible_at,
      },
      201
    );
  } catch (error: any) {
    console.error('Erreur API Case B:', error);
    const isBusinessError =
      error.message?.includes('déjà') ||
      error.message?.includes('validée') ||
      error.message?.includes('validé');

    return apiError(error.message || 'Erreur interne', isBusinessError ? 400 : 500);
  }
}
