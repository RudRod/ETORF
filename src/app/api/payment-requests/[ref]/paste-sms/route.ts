import { NextRequest } from 'next/server';
import { pasteSmsSchema } from '@/lib/api/schemas/manual-confirm';
import { pasteSmsAndConfirm } from '@/lib/services/manual-confirm-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = pasteSmsSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;
    const { data: pr } = await supabase
      .from('payment_requests')
      .select('id')
      .eq('reference', params.ref)
      .single();

    if (!pr) return apiError('Demande introuvable', 404);

    const confirmed = await pasteSmsAndConfirm(
      pr.id,
      result.data.raw_sms,
      user.account_id
    );

    return apiSuccess({
      message: confirmed.validated
        ? 'Paiement validé via SMS.'
        : 'Certaines informations manquent dans le SMS. Confirmez manuellement.',
      validated: confirmed.validated,
      receipt: confirmed.receipt,
    });
  } catch (error: any) {
    console.error('Erreur API Paste SMS:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
