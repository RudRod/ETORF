import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const receiverId = req.nextUrl.searchParams.get('receiver_id');
    const supabase = createAdminClient() as any;

    // Vérifier la propriété si receiver_id fourni
    if (receiverId) {
      const { data: receiver } = await supabase
        .from('fund_receivers')
        .select('account_id')
        .eq('id', receiverId)
        .single();

      if (!receiver || receiver.account_id !== user.account_id) {
        return apiError('Receiver introuvable ou non autorisé', 403);
      }
    }

    // Récupérer les jobs de rapport
    let query = supabase
      .from('report_jobs')
      .select(
        `id, frequency, period_start, period_end, status, storage_path,
         created_at, ready_at,
         fund_receivers(display_name)`
      )
      .order('created_at', { ascending: false })
      .limit(50);

    if (receiverId) {
      query = query.eq('receiver_id', receiverId);
    } else {
      // Sinon, tous les receivers du user
      const { data: receivers } = await supabase
        .from('fund_receivers')
        .select('id')
        .eq('account_id', user.account_id);

      const ids = (receivers || []).map((r: any) => r.id);
      if (ids.length === 0) return apiSuccess({ reports: [] });
      query = query.in('receiver_id', ids);
    }

    const { data: reports, error } = await query;

    if (error) {
      console.error('Erreur API Reports List:', error);
      return apiError(error.message, 500);
    }

    return apiSuccess({ reports: reports || [] });
  } catch (error: any) {
    console.error('Erreur API Reports List:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
