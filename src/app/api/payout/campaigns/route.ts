import { NextRequest } from 'next/server';
import { createCampaignSchema } from '@/lib/api/schemas/payout';
import { createCampaign } from '@/lib/services/payout-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = createCampaignSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    // Retrouver le receiver payout du user
    const supabase = createAdminClient() as any;
    const { data: receiver, error: rErr } = await supabase
      .from('fund_receivers')
      .select('id')
      .eq('account_id', user.account_id)
      .eq('kind', 'payout')
      .single();

    if (rErr || !receiver) {
      return apiError(
        "Aucun projet payout trouvé pour ce compte. Créez d'abord votre projet payout.",
        400
      );
    }

    const campaign = await createCampaign(user.account_id, receiver.id, result.data);

    return apiSuccess(
      {
        message: 'Campagne créée avec succès',
        campaign,
        link: `/c/${campaign.slug}`,
      },
      201
    );
  } catch (error: any) {
    console.error('Erreur API Payout Campaigns:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
