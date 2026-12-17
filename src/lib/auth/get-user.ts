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
    // 1. Lire la session via cookies
    const supabase = await createClient();
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

    if (authError || !authUser || !authUser.email) {
      return {
        user: null,
        errorResponse: apiError('Non autorisé. Veuillez vous connecter.', 401),
      };
    }

    // À ce stade, TypeScript sait que authUser.email est un string (grâce au check ci-dessus)
    const userId: string = authUser.id;
    const userEmail: string = authUser.email;

    // 2. Récupérer le compte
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

    // 3. Vérifier le statut
    if (account.status === 'closed') {
      return {
        user: null,
        errorResponse: apiError('Ce compte a été fermé.', 403),
      };
    }

    // 4. Retour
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
      errorResponse: apiError(
        error.message || 'Erreur d\'authentification',
        500
      ),
    };
  }
}
