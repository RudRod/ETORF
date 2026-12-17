import { NextRequest } from 'next/server';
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

/**
 * Récupère l'utilisateur authentifié depuis :
 * 1. Les cookies de session Supabase (mode par défaut, app Android + PWA)
 * 2. Le header Authorization: Bearer <jwt> (fallback)
 *
 * Retourne { user, errorResponse } — si errorResponse !== null, il faut la renvoyer.
 */
export async function getAuthenticatedUser(): Promise<AuthResult> {
  try {
    // ----------------------------------------------------------------
    // 1. Essayer via cookies de session Supabase
    // ----------------------------------------------------------------
    const supabase = await createClient();
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

    let userId: string | null = null;
    let userEmail: string | null = null;

    if (!authError && authUser && authUser.email) {
      userId = authUser.id;
      userEmail = authUser.email;
    }

    // ----------------------------------------------------------------
    // 2. Si pas de cookie, essayer via header Authorization
    //    (fallback pour les clients API qui utilisent un JWT)
    // ----------------------------------------------------------------
    if (!userId) {
      // On ne peut pas lire le header sans contexte de requête ici,
      // donc on s'appuie uniquement sur les cookies pour l'instant.
      // Les clients API qui veulent utiliser un Bearer token doivent
      // passer par une autre route dédiée.
      return {
        user: null,
        errorResponse: apiError('Non autorisé. Veuillez vous connecter.', 401),
      };
    }

    // ----------------------------------------------------------------
    // 3. Récupérer le compte dans public.accounts
    // ----------------------------------------------------------------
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

    // ----------------------------------------------------------------
    // 4. Vérifier que le compte n'est pas suspendu / fermé
    // ----------------------------------------------------------------
    if (account.status === 'closed') {
      return {
        user: null,
        errorResponse: apiError('Ce compte a été fermé.', 403),
      };
    }

    // ----------------------------------------------------------------
    // 5. Retourner l'utilisateur authentifié
    // ----------------------------------------------------------------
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
