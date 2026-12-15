import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const supabase = createAdminClient() as any;

    const { data: campaign, error } = await supabase
      .from('payout_campaigns')
      .select(
        'id, slug, reason, description, default_amount, currency, active, expires_at, created_at, payment_count, total_paid'
      )
      .eq('slug', params.slug)
      .single();

    if (error || !campaign) {
      return apiError('Campagne introuvable', 404);
    }

    if (!campaign.active) {
      return apiError('Cette campagne est fermée', 410);
    }

    if (campaign.expires_at && new Date(campaign.expires_at) < new Date()) {
      return apiError('Cette campagne a expiré', 410);
    }

    return apiSuccess({ campaign });
  } catch (error: any) {
    console.error('Erreur API Payout Campaign GET:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
