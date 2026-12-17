import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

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

    const supabase = createAdminClient() as any;

    // 1. Récupérer le dossier KYC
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

    // 2. Mettre à jour le KYC
    await supabase
      .from('kyc_documents')
      .update({
        review_status: 'approved',
        reviewed_at: now,
        reviewed_by: user.account_id,
      })
      .eq('id', params.id);

    // 3. Activer le projet ou le freelance
    if (doc.project_id) {
      await supabase
        .from('projects')
        .update({
          status: 'active',
          approved_at: now,
          approved_by: user.account_id,
        })
        .eq('id', doc.project_id);
    }

    if (doc.freelance_id) {
      await supabase
        .from('freelance_sellers')
        .update({
          status: 'active',
          approved_at: now,
          approved_by: user.account_id,
        })
        .eq('id', doc.freelance_id);
    }

    // 4. Vérifier le compte
    await supabase
      .from('accounts')
      .update({ status: 'verified' })
      .eq('id', doc.account_id);

    // 5. Log audit
    await supabase.from('audit_log').insert({
      actor_type: 'account',
      actor_id: user.account_id,
      action: 'kyc.approved',
      target_table: 'kyc_documents',
      target_id: params.id,
      after: {
        review_status: 'approved',
        project_id: doc.project_id,
        freelance_id: doc.freelance_id,
      },
    });

    return apiSuccess({
      message: 'Dossier KYC approuvé. Le projet est maintenant actif.',
      document_id: params.id,
    });
  } catch (error: any) {
    console.error('Erreur API KYC Approve:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
