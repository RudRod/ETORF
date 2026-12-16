import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { apiSuccess } from '@/lib/api/response';

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
    return apiSuccess({ message: 'Déconnexion réussie' });
  } catch (error: any) {
    // Même en cas d'erreur, on considère la déconnexion comme réussie côté client
    return apiSuccess({ message: 'Déconnexion effectuée' });
  }
}
