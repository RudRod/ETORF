import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiError } from '@/lib/api/response';

type AuthResult =
  | {
      user: {
        id: string;
        email: string;
        account_id: string;
        role: string;
      };
      errorResponse: null;
    }
  | {
      user: null;
      errorResponse: ReturnType<typeof apiError>;
    };

export async function getAuthenticatedUser(): Promise<AuthResult> {
  try {
    const supabase = await createClient();
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

    if (authError || !authUser || !authUser.email) {
      return {
        user: null,
        errorResponse: apiError('Non autorisé. Veuillez vous connecter.', 401),
      };
    }

    const userId: string = authUser.id;
    const userEmail: string = authUser.email;

    const admin = createAdminClient() as any;
    const { data: account, error: accErr } = await admin
      .from('accounts')
      .select('id, role, status')
      .eq('email', userEmail)
      .single();

    if (accErr || !account) {
      return {
        user: null,
        errorResponse: apiError('Compte utilisateur introuvable.', 404),
      };
    }

    // Vérifier le statut du compte
    if (account.status === 'closed') {
      return {
        user: null,
        errorResponse: apiError('Ce compte a été fermé.', 403),
      };
    }

    if (account.status === 'suspended') {
      return {
        user: null,
        errorResponse: apiError('Ce compte est suspendu. Contactez le support.', 403),
      };
    }

    return {
      user: {
        id: userId,
        email: userEmail,
        account_id: account.id,
        role: account.role,
      },
      errorResponse: null,
    };
  } catch (error: any) {
    console.error('Erreur getAuthenticatedUser:', error);
    return {
      user: null,
      errorResponse: apiError('Erreur d\'authentification', 500),
    };
  }
}
