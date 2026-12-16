import { NextRequest } from 'next/server';
import { manualConfirmSchema } from '@/lib/api/schemas/manual-confirm';
import { manualConfirmPayment } from '@/lib/services/manual-confirm-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { createAdminClient } from '@/lib/supabase/admin';
import { notifyClientPaymentConfirmed } from '@/lib/email/notify';

export async function POST(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = manualConfirmSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;
    const { data: pr } = await supabase
      .from('payment_requests')
      .select('id')
      .eq('reference', params.ref)
      .single();

    if (!pr) return apiError('Demande introuvable', 404);

    const confirmed = await manualConfirmPayment(pr.id, result.data, user.account_id);

    // Si validé, notifier le client (non bloquant)
    if (confirmed.validated) {
      notifyClientPaymentConfirmed(pr.id).catch((err) =>
        console.error('Erreur notifyClientPaymentConfirmed (non bloquant):', err)
      );
    }

    return apiSuccess({
      message: confirmed.validated
        ? 'Paiement validé. Le reçu est disponible.'
        : 'Certains points ne sont pas confirmés. La demande reste en attente.',
      validated: confirmed.validated,
      receipt: confirmed.receipt,
    });
  } catch (error: any) {
    console.error('Erreur API Manual Confirm:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
