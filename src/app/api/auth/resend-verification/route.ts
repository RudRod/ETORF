import { NextRequest } from 'next/server';
import { z } from 'zod';
import { resendVerificationEmail } from '@/lib/email/verification';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';

const resendSchema = z.object({
  email: z.string().email('Email invalide'),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = resendSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const res = await resendVerificationEmail(result.data.email);

    if (!res.sent && res.error === 'Cet email est déjà vérifié') {
      return apiError('Cet email est déjà vérifié', 400);
    }

    // Anti-énumération : on retourne toujours succès si l'email n'existe pas
    return apiSuccess({
      message:
        'Si un compte existe avec cet email et n\'est pas encore vérifié, un nouveau lien a été envoyé.',
    });
  } catch (error: any) {
    console.error('Erreur API Resend Verification:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
