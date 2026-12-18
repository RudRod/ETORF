import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const supabase = createAdminClient() as any;

    // 1. Récupérer le rapport
    const { data: report } = await supabase
      .from('report_jobs')
      .select(
        `id, storage_path, status, frequency, period_start, period_end,
         fund_receivers(account_id)`
      )
      .eq('id', params.id)
      .single();

    if (!report) return apiError('Rapport introuvable', 404);

    // 2. Vérifier la propriété
    if ((report as any).fund_receivers.account_id !== user.account_id && user.role !== 'admin') {
      return apiError('Non autorisé', 403);
    }

    if (report.status !== 'ready' || !report.storage_path) {
      return apiError('Rapport non disponible', 410);
    }

    // 3. Générer une URL signée (5 min)
    const { data: urlData, error: urlErr } = await supabase.storage
      .from('reports')
      .createSignedUrl(report.storage_path, 5 * 60);

    if (urlErr || !urlData?.signedUrl) {
      return apiError('Erreur génération URL de téléchargement', 500);
    }

    // 4. Rediriger vers l'URL signée
    return Response.redirect(urlData.signedUrl, 302);
  } catch (error: any) {
    console.error('Erreur API Report Download:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
