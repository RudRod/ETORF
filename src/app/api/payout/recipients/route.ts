import { NextRequest } from 'next/server';
import { z } from 'zod';
import { registerRecipientSchema } from '@/lib/api/schemas/payout';
import { registerRecipient } from '@/lib/services/payout-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { enforceRateLimit } from '@/lib/security/rate-limit';

const bodySchema = registerRecipientSchema.extend({
  campaign_slug: z.string().min(3, 'Slug de campagne requis'),
});

export async function POST(req: NextRequest) {
  try {
    // Rate limiting : 10 inscriptions / min par IP
    const rateCheck = await enforceRateLimit(req, 'payoutRegister');
    if (!rateCheck.ok) return rateCheck.response;

    const body = await req.json();
    const result = bodySchema.safeParse(body);

    if (!result.success) return apiZodError(result.error);

    const { campaign_slug, ...recipientData } = result.data;

    const recipient = await registerRecipient(campaign_slug, recipientData);

    return apiSuccess(
      {
        message: 'Inscription enregistrée. Le payeur va confirmer votre paiement.',
        recipient: {
          id: recipient.id,
          full_name: recipient.full_name,
          phone: recipient.phone,
          amount_expected: recipient.amount_expected,
          status: recipient.status,
        },
      },
      201
    );
  } catch (error: any) {
    console.error('Erreur API Payout Recipients POST:', error);
    return apiError(error.message || 'Erreur interne', 400);
  }
}
