import { NextRequest } from 'next/server';
import { z } from 'zod';
import { authenticateMarketplace } from '@/lib/auth/marketplace-key';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';

const updateSchema = z.object({
  status: z.enum(['pending', 'active', 'suspended', 'closed']).optional(),
  display_name: z.string().min(2).max(100).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await authenticateMarketplace(req);
    if (!auth.ok) return apiError(auth.error, auth.status);

    const body = await req.json();
    const result = updateSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;

    // Vérifier que le vendeur appartient bien à cette marketplace
    const { data: seller } = await supabase
      .from('marketplace_sellers')
      .select('id, project_id, marketplace_id')
      .eq('id', params.id)
      .eq('marketplace_id', auth.marketplace.project_id)
      .single();

    if (!seller) return apiError('Vendeur introuvable ou non autorisé', 404);

    const updates: any = {};
    if (result.data.status) updates.status = result.data.status;
    await supabase
      .from('marketplace_sellers')
      .update(updates)
      .eq('id', params.id);

    if (result.data.display_name) {
      await supabase
        .from('projects')
        .update({ name: result.data.display_name })
        .eq('id', seller.project_id);
    }

    return apiSuccess({ message: 'Vendeur mis à jour', seller_id: params.id });
  } catch (error: any) {
    console.error('Erreur API Marketplace Seller PATCH:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await authenticateMarketplace(req);
    if (!auth.ok) return apiError(auth.error, auth.status);

    const supabase = createAdminClient() as any;

    const { data: seller } = await supabase
      .from('marketplace_sellers')
      .select('id, project_id')
      .eq('id', params.id)
      .eq('marketplace_id', auth.marketplace.project_id)
      .single();

    if (!seller) return apiError('Vendeur introuvable ou non autorisé', 404);

    // Marquer comme fermé (pas de suppression physique)
    await supabase
      .from('marketplace_sellers')
      .update({ status: 'closed' })
      .eq('id', params.id);

    await supabase
      .from('projects')
      .update({ status: 'closed' })
      .eq('id', seller.project_id);

    return apiSuccess({ message: 'Vendeur fermé', seller_id: params.id });
  } catch (error: any) {
    console.error('Erreur API Marketplace Seller DELETE:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
