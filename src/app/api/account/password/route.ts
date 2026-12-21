import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';

const schema = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(8, 'Nouveau mot de passe : 8 caractères minimum'),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = schema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = await createClient();

    // 1. Vérifier le mot de passe actuel (via signInWithPassword)
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.email) return apiError('Non autorisé', 401);

    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: result.data.current_password,
    });

    if (signInErr) {
      return apiError('Mot de passe actuel incorrect', 400);
    }

    // 2. Mettre à jour le mot de passe
    const { error: updateErr } = await supabase.auth.updateUser({
      password: result.data.new_password,
    });

    if (updateErr) {
      return apiError(updateErr.message, 500);
    }

    return apiSuccess({ message: 'Mot de passe modifié' });
  } catch (error: any) {
    console.error('Erreur API Password:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
