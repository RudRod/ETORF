import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { loginSchema } from '@/lib/api/schemas/auth';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { enforceRateLimit } from '@/lib/security/rate-limit';

export async function POST(req: NextRequest) {
  try {
    // 1. Rate limiting par IP (10 / 15 min)
    const ipRateCheck = await enforceRateLimit(req, 'login');
    if (!ipRateCheck.ok) return ipRateCheck.response;

    const body = await req.json();
    const result = loginSchema.safeParse(body);

    if (!result.success) {
      return apiZodError(result.error);
    }

    const { email, password } = result.data;

    // 2. Rate limiting par email (5 / 15 min) — empêche le brute-force d'un compte
    const emailRateCheck = await enforceRateLimit(req, 'login', `email:${email.toLowerCase()}`);
    if (!emailRateCheck.ok) return emailRateCheck.response;

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return apiError('Email ou mot de passe incorrect.', 401);
    }

    return apiSuccess({
      message: 'Connexion réussie.',
      user: { id: data.user.id, email: data.user.email },
    });
  } catch (error: any) {
    console.error('Erreur API Login:', error);
    return apiError('Erreur interne', 500);
  }
}
