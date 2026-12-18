import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { registerSchema } from '@/lib/api/schemas/auth';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { sendVerificationEmail } from '@/lib/email/verification';
import { enforceRateLimit } from '@/lib/security/rate-limit';

export async function POST(req: NextRequest) {
  try {
    // Rate limiting par IP : 5 inscriptions / heure
    const rateCheck = await enforceRateLimit(req, 'register');
    if (!rateCheck.ok) return rateCheck.response;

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
