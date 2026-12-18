import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { registerSchema } from '@/lib/api/schemas/auth';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { sendVerificationEmail } from '@/lib/email/verification';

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
      return apiError(
        authError?.message || 'Erreur lors de la création du compte auth',
        400
      );
    }

    // 2. Création dans notre table public.accounts
    const adminSupabase = createAdminClient() as any;

    const { error: dbError } = await adminSupabase
      .from('accounts')
      .insert({
        id: authData.user.id,
        email,
        full_name,
        role,
        status: 'pending',
      });

    if (dbError) {
      return apiError(`Erreur base de données : ${dbError.message}`, 500);
    }

    // 3. Envoyer l'email de vérification (non bloquant)
    // Si l'envoi échoue, le compte est quand même créé → l'utilisateur
    // pourra demander un renvoi depuis la page de login.
    sendVerificationEmail(authData.user.id, email, full_name).catch((err) =>
      console.error('Erreur envoi email vérification (non bloquant):', err)
    );

    return apiSuccess(
      {
        message:
          'Compte créé. Un email de vérification a été envoyé. Vérifiez votre boîte de réception.',
        user: { id: authData.user.id, email, role },
      },
      201
    );
  } catch (error: any) {
    console.error('Erreur API Register:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
