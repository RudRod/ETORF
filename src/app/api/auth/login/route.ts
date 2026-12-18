import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { loginSchema } from '@/lib/api/schemas/auth';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { enforceRateLimit } from '@/lib/security/rate-limit';

export async function POST(req: NextRequest) {
  try {
    // Rate limiting par IP : 10 tentatives / 15 min
    const rateCheck = await enforceRateLimit(req, 'login');
    if (!rateCheck.ok) return rateCheck.response;

    const body = await req.json();
    const result = loginSchema.safeParse(body);

    if (!result.success) {
      return apiZodError(result.error);
    }

    const { email, password } = result.data;

    // Supabase gère la connexion et pose les cookies via le client server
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
    return apiError(error.message || 'Erreur interne', 500);
  }
}
