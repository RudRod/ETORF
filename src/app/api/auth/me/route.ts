import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';

export async function GET(req: NextRequest) {
  try {
    // 1. Vérifier la session Supabase via cookies
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError('Non autorisé. Veuillez vous connecter.', 401);
    }

    // 2. Récupérer le compte dans public.accounts
    const admin = createAdminClient() as any;
    const { data: account, error: accErr } = await admin
      .from('accounts')
      .select('id, email, full_name, role, status, phone')
      .eq('email', user.email)
      .single();

    if (accErr || !account) {
      return apiError('Compte introuvable', 404);
    }

    // 3. Récupérer les fund_receivers associés (pour savoir quels receivers sont dispo)
    const { data: receivers } = await admin
      .from('fund_receivers')
      .select('id, kind, display_name, status')
      .eq('account_id', account.id);

    // 4. Retourner le tout
    return apiSuccess({
      account: {
        id: account.id,
        email: account.email,
        full_name: account.full_name,
        role: account.role,
        status: account.status,
        phone: account.phone,
      },
      receivers: receivers || [],
    });
  } catch (error: any) {
    console.error('Erreur API Auth Me:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
