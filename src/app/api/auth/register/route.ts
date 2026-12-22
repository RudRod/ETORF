import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { registerSchema } from '@/lib/api/schemas/auth';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { sendVerificationEmail } from '@/lib/email/verification';
import { enforceRateLimit } from '@/lib/security/rate-limit';

export async function POST(req: NextRequest) {
  try {
    // 1. Rate limiting par IP (5 / heure)
    const ipRateCheck = await enforceRateLimit(req, 'register');
    if (!ipRateCheck.ok) return ipRateCheck.response;

    const body = await req.json();

    // 2. Honeypot : champ "_honey" doit être vide (si rempli → bot)
    if (body._honey && body._honey.length > 0) {
      // Bot détecté → on retourne un faux succès pour ne pas l'alerter
      console.warn('[Register] Honeypot triggered:', body.email);
      return apiSuccess({
        message: 'Compte créé.',
        user: { id: 'fake', email: body.email, role: body.role },
      }, 201);
    }

    const result = registerSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const { email, password, full_name, role } = result.data;

    // 3. Rate limiting par email (3 / heure)
    const emailRateCheck = await enforceRateLimit(req, 'register', `email:${email.toLowerCase()}`);
    if (!emailRateCheck.ok) return emailRateCheck.response;

    // 4. Création dans Supabase Auth
    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError || !authData.user) {
      return apiError(
        authError?.message || 'Erreur lors de la création du compte',
        400
      );
    }

    // 5. Création dans notre table public.accounts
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
      return apiError('Erreur base de données', 500);
    }

    // 6. Email de vérification (non bloquant)
    sendVerificationEmail(authData.user.id, email, full_name).catch((err) =>
      console.error('Erreur envoi email vérification (non bloquant):', err)
    );

    return apiSuccess(
      {
        message: 'Compte créé. Un email de vérification a été envoyé. Vérifiez votre boîte de réception.',
        user: { id: authData.user.id, email, role },
      },
      201
    );
  } catch (error: any) {
    console.error('Erreur API Register:', error);
    return apiError('Erreur interne', 500);
  }
}
