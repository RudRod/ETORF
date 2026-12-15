import { NextRequest } from 'next/server';
import { confirmPayoutSchema } from '@/lib/api/schemas/payout';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { createAdminClient } from '@/lib/supabase/admin';
import { generatePayoutReference } from '@/lib/services/payout-service';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = confirmPayoutSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;

    // 1. Récupérer le destinataire et vérifier qu'il appartient bien à ce compte
    const { data: recipient, error: recErr } = await supabase
      .from('payout_recipients')
      .select(
        'id, campaign_id, full_name, phone, operator, amount_expected, status, payout_campaigns!inner(account_id, receiver_id)'
      )
      .eq('id', params.id)
      .single();

    if (recErr || !recipient) {
      return apiError('Destinataire introuvable', 404);
    }

    // Vérifier la propriété
    const campaignAccountId = (recipient as any).payout_campaigns.account_id;
    if (campaignAccountId !== user.account_id && user.role !== 'admin') {
      return apiError('Non autorisé', 403);
    }

    if (recipient.status === 'paid') {
      return apiError('Ce destinataire a déjà été payé', 409);
    }

    const receiverId = (recipient as any).payout_campaigns.receiver_id;

    // 2. Générer la référence unique
    const refData = await generatePayoutReference(receiverId);

    // 3. Créer l'offre "payout" si elle n'existe pas (pour lier le payment_request)
    // On utilise l'offre par défaut : on cherche une offre existante du receiver
    // Sinon on crée une offre générique "Payout campagne"
    let offerId: string;
    const { data: existingOffer } = await supabase
      .from('offers')
      .select('id')
      .eq('receiver_id', receiverId)
      .eq('name', 'Payout campagne')
      .limit(1)
      .single();

    if (existingOffer) {
      offerId = existingOffer.id;
    } else {
      const { data: newOffer, error: offerErr } = await supabase
        .from('offers')
        .insert({
          receiver_id: receiverId,
          name: 'Payout campagne',
          description: 'Offre générique pour les campagnes de payout',
          price: 1,
          delivery_type: 'after_payment',
          active: false, // Non listée publiquement
        })
        .select('id')
        .single();
      if (offerErr) return apiError(`Erreur offre : ${offerErr.message}`, 500);
      offerId = newOffer.id;
    }

    // 4. Créer le payment_request
    const { data: paymentRequest, error: prErr } = await supabase
      .from('payment_requests')
      .insert({
        receiver_id: receiverId,
        offer_id: offerId,
        amount_expected: recipient.amount_expected,
        reference: refData.reference,
        reference_sequence: refData.sequence,
        reference_length: refData.length,
        status: 'validated', // Confirmation directe par le payeur (mode manuel)
        source: 'manual_web',
        client_operator: recipient.operator,
        client_phone: recipient.phone,
        transaction_id: result.data.transaction_id,
        validated_at: new Date().toISOString(),
        verified_at: new Date().toISOString(),
        submitted_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
        verification_details: {
          name_match: result.data.name_match,
          manual_payout_confirmation: true,
        },
      })
      .select()
      .single();

    if (prErr) {
      return apiError(`Erreur payment_request : ${prErr.message}`, 500);
    }

    // Le trigger de payment_requests crée automatiquement le reçu quand status = 'validated'
    // On récupère le receipt_id depuis le payment_request
    const { data: prUpdated } = await supabase
      .from('payment_requests')
      .select('receipt_id')
      .eq('id', paymentRequest.id)
      .single();

    // 5. Mettre à jour le destinataire
    await supabase
      .from('payout_recipients')
      .update({
        status: 'paid',
        payment_request_id: paymentRequest.id,
        receipt_id: prUpdated?.receipt_id || null,
        paid_at: new Date().toISOString(),
      })
      .eq('id', params.id);

    // 6. Log dans transaction_timeline
    await supabase.from('transaction_timeline').insert({
      payout_recipient_id: params.id,
      step: 'paid',
      actor: 'payer',
      message: 'Paiement confirmé par le payeur',
      metadata: {
        transaction_id: result.data.transaction_id,
        reference: refData.reference,
        name_match: result.data.name_match,
      },
    });

    return apiSuccess({
      message: 'Paiement confirmé. Le reçu QR est maintenant disponible.',
      recipient: {
        id: params.id,
        status: 'paid',
        paid_at: new Date().toISOString(),
      },
      payment_request_id: paymentRequest.id,
      reference: refData.reference,
    });
  } catch (error: any) {
    console.error('Erreur API Confirm Payout:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
        }
