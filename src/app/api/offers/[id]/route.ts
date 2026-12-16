import { NextRequest } from 'next/server';
import { updateOfferSchema } from '@/lib/api/schemas/offer';
import { updateOffer, archiveOffer } from '@/lib/services/offer-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { createAdminClient } from '@/lib/supabase/admin';

async function checkOfferOwnership(offerId: string, accountId: string) {
  const supabase = createAdminClient() as any;
  const { data: offer } = await supabase
    .from('offers')
    .select('id, receiver_id, fund_receivers(account_id)')
    .eq('id', offerId)
    .single();

  if (!offer) return null;
  if ((offer as any).fund_receivers.account_id !== accountId) return null;
  return offer;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const offer = await checkOfferOwnership(params.id, user.account_id);
    if (!offer) return apiError('Offre introuvable ou non autorisée', 403);

    const body = await req.json();
    const result = updateOfferSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const updated = await updateOffer(params.id, result.data);
    return apiSuccess({ message: 'Offre mise à jour', offer: updated });
  } catch (error: any) {
    console.error('Erreur API Offer PATCH:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const offer = await checkOfferOwnership(params.id, user.account_id);
    if (!offer) return apiError('Offre introuvable ou non autorisée', 403);

    const archived = await archiveOffer(params.id);
    return apiSuccess({ message: 'Offre archivée', offer: archived });
  } catch (error: any) {
    console.error('Erreur API Offer DELETE:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
