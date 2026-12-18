import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { enforceRateLimit } from '@/lib/security/rate-limit';

const createPaymentRequestSchema = z.object({
  offer_id: z.string().uuid("ID d'offre invalide"),
  public_key: z.string().optional(),
  client_operator: z.string().optional(),
  client_phone: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    // Rate limiting : 30 créations / min par IP
    const rateCheck = await enforceRateLimit(req, 'createPaymentRequest');
    if (!rateCheck.ok) return rateCheck.response;

    const body = await req.json();
    const result = createPaymentRequestSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const { offer_id, public_key, client_operator, client_phone } = result.data;
    const supabase = createAdminClient() as any;

    const { data: offer, error: offerErr } = await supabase
      .from('offers')
      .select(
        'id, name, price, currency, receiver_id, active, archived_at, fund_receivers(id, status, display_name, public_key, reference_length)'
      )
      .eq('id', offer_id)
      .single();

    if (offerErr || !offer) return apiError('Offre introuvable', 404);
    if (!offer.active || offer.archived_at) return apiError('Offre archivée ou inactive', 410);

    const receiver = (offer as any).fund_receivers;
    if (!receiver || receiver.status !== 'active') {
      return apiError("Le receveur de cette offre n'est pas actif", 410);
    }

    if (public_key && receiver.public_key !== public_key) {
      return apiError('Clé publique invalide pour cette offre', 403);
    }

    const { data: refData, error: refErr } = await supabase.rpc('fn_next_reference', {
      p_receiver_id: offer.receiver_id,
    });

    if (refErr || !refData || !refData[0]) {
      return apiError(`Erreur génération référence : ${refErr?.message}`, 500);
    }

    const { reference, sequence, length } = refData[0];

    const { data: paymentRequest, error: prErr } = await supabase
      .from('payment_requests')
      .insert({
        receiver_id: offer.receiver_id,
        offer_id: offer.id,
        amount_expected: offer.price,
        currency: offer.currency,
        reference,
        reference_sequence: sequence,
        reference_length: length,
        status: 'awaiting_payment',
        source: 'manual_web',
        client_operator: client_operator || null,
        client_phone: client_phone || null,
      })
      .select('id, reference, amount_expected, currency, status, expires_at')
      .single();

    if (prErr) return apiError(`Erreur création demande : ${prErr.message}`, 500);

    return apiSuccess(
      {
        message: 'Demande de paiement créée',
        payment_request: paymentRequest,
        pay_url: `/pay/${paymentRequest.reference}`,
        offer: {
          name: offer.name,
          price: offer.price,
          currency: offer.currency,
        },
        receiver: {
          name: receiver.display_name,
        },
      },
      201
    );
  } catch (error: any) {
    console.error('Erreur API Payment Requests POST:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
