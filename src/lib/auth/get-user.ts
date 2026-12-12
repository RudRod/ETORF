import { createClient } from '@/lib/supabase/server';
import { apiError } from '@/lib/api/response';
import { NextResponse } from 'next/server';

export async function getAuthenticatedUser() {
  const supabase = await createClient();
  
  // On récupère l'utilisateur depuis la session Supabase
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return { user: null, errorResponse: apiError('Non autorisé. Veuillez vous connecter.', 401) };
  }

  // On récupère l'account_id depuis la table accounts
  // On caste en any pour bypasser la vérification des types en attendant
  const { data: account, error: accountError } = await (supabase as any)
    .from('accounts')
    .select('id')
    .eq('email', user.email)
    .single();

  if (accountError || !account) {
    return { user: null, errorResponse: apiError('Compte utilisateur introuvable.', 404) };
  }

  return { user: { ...user, account_id: account.id }, errorResponse: null };
}
