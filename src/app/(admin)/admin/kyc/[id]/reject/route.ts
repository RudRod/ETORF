import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

const rejectSchema = z.object({
  reason: z.string().min(5, 'Motif requis (5 caractères minimum)').max(1000),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    if (user.role !== 'admin') {
      return apiError('Réservé aux administrateurs ETORF', 403);
    }

    const body = await req.json();
    const result = rejectSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;

    const { data: doc, error: docErr } = await supabase
      .from('kyc_documents')
      .select('id, review_status, project_id, freelance_id, account_id')
      .eq('id', params.id)
      .single();

    if (docErr || !doc) return apiError('Dossier introuvable', 404);

    if (doc.review_status !== 'pending') {
      return apiError('Ce dossier a déjà été traité', 400);
    }

    const now = new Date().toISOString();

    // 1. Mettre à jour le KYC
    await supabase
      .from('kyc_documents')
      .update({
        review_status: 'rejected',
        reviewed_at: now,
        reviewed_by: user.account_id,
        rejection_reason: result.data.reason,
      })
      .eq('id', params.id);

    // 2. Marquer le projet / freelance comme rejeté
    if (doc.project_id) {
      await supabase
        .from('projects')
        .update({
          status: 'rejected',
          rejection_reason: result.data.reason,
        })
        .eq('id', doc.project_id);
    }

    if (doc.freelance_id) {
      await supabase
        .from('freelance_sellers')
        .update({
          status: 'rejected',
          rejection_reason: result.data.reason,
        })
        .eq('id', doc.freelance_id);
    }

    // 3. Log audit
    await supabase.from('audit_log').insert({
      actor_type: 'account',
      actor_id: user.account_id,
      action: 'kyc.rejected',
      target_table: 'kyc_documents',
      target_id: params.id,
      after: {
        review_status: 'rejected',
        rejection_reason: result.data.reason,
      },
    });

    return apiSuccess({
      message: 'Dossier KYC rejeté',
      document_id: params.id,
      rejection_reason: result.data.reason,
    });
  } catch (error: any) {
    console.error('Erreur API KYC Reject:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
