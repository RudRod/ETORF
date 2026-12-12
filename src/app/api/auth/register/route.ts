import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { registerSchema } from '@/lib/api/schemas/auth';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = registerSchema.safeParse(body);

    if (!result.success) {
      return apiZodError(result.error);
    }

    const { email, password, full_name, role } = result.data;

    // 1. Création dans Supabase Auth
    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError || !authData.user) {
      return apiError(authError?.message || 'Erreur lors de la création du compte auth', 400);
    }

    // 2. Création dans notre table public.accounts
    // On utilise le client admin pour bypasser les RLS (l'utilisateur n'est pas encore connecté)
    const adminSupabase = createAdminClient() as any;
    
    const { error: dbError } = await adminSupabase
      .from('accounts')
      .insert({
        id: authData.user.id, // On lie l'ID Supabase Auth à notre table
        email,
        full_name,
        role,
        status: 'pending', // En attente de validation admin
      });

    if (dbError) {
      // En cas d'erreur, on pourrait supprimer l'utilisateur Auth, mais on laisse pour l'instant
      return apiError(`Erreur base de données : ${dbError.message}`, 500);
    }

    return apiSuccess({
      message: 'Compte créé. En attente de validation par un administrateur.',
      user: { id: authData.user.id, email, role },
    }, 201);

  } catch (error: any) {
    console.error('Erreur API Register:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
