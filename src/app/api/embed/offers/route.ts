import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';

export async function GET(req: NextRequest) {
  try {
    const publicKey = req.nextUrl.searchParams.get('public_key');
    if (!publicKey) return apiError('public_key requis', 400);

    const supabase = createAdminClient() as any;

    // 1. Retrouver le receiver via la clé publique
    const { data: receiver } = await supabase
      .from('fund_receivers')
      .select('id, display_name, status')
      .eq('public_key', publicKey)
      .single();

    if (!receiver) return apiError('Projet introuvable', 404);
    if (receiver.status !== 'active') return apiError('Projet inactif', 410);

    // 2. Lister les offres actives
    const { data: offers } = await supabase
      .from('offers')
      .select('id, name, description, price, currency, delivery_type, delivery_details, sort_order')
      .eq('receiver_id', receiver.id)
      .eq('active', true)
      .is('archived_at', null)
      .order('sort_order', { ascending: true });

    return apiSuccess({
      receiver: { name: receiver.display_name },
      offers: offers || [],
    });
  } catch (error: any) {
    console.error('Erreur API Embed Offers:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
