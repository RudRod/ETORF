import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { notifyReceiverPendingPayment } from '@/lib/email/notify';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { convertAmount } from '@/lib/currency/converter';
import { getCurrencyForCountry } from '@/lib/currency/countries';

const submitSchema = z.object({
  transaction_id: z.string().min(4, 'ID de transaction requis').max(100),
  client_operator: z.string().min(2, 'Opérateur requis').max(50),
  client_email: z.string().email('Email invalide').optional().or(z.literal('')),
  client_country: z.string().length(2).optional(),
  client_currency: z.string().length(3).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    const rateCheck = await enforceRateLimit(req, 'submitPayment');
    if (!rateCheck.ok) return rateCheck.response;

    const body = await req.json();
    const result = submitSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;

    const { data: pr, error } = await supabase
      .from('payment_requests')
      .select(
        'id, status, expires_at, receiver_id, amount_expected, currency, delivery_confirmation_required, offers(delivery_type, delivery_mechanism)'
      )
      .eq('reference', params.ref)
      .single();

    if (error || !pr) return apiError('Demande introuvable', 404);

    if (pr.status !== 'awaiting_payment') {
      return apiError(`Cette demande n'est plus en attente de paiement (statut : ${pr.status})`, 409);
    }

    if (new Date(pr.expires_at) < new Date()) {
      return apiError('Cette demande a expiré', 410);
    }

    const offer = (pr as any).offers;
    const requiresDeliveryConfirmation =
      pr.delivery_confirmation_required ||
      (offer?.delivery_type === 'after_payment' && offer?.delivery_mechanism === 'manual');

    if (requiresDeliveryConfirmation && (!result.data.client_email || result.data.client_email === '')) {
      return apiError('Un email est obligatoire pour cette offre (livraison manuelle requise)', 400);
    }

    const clientCountry = result.data.client_country || null;
    const clientCurrency =
      result.data.client_currency ||
      (clientCountry ? getCurrencyForCountry(clientCountry) : 'XOF');

    let conversionDetails: any = null;
    if (clientCurrency !== pr.currency) {
      const conversion = await convertAmount(clientCurrency, pr.currency, 1);
      conversionDetails = {
        client_currency: clientCurrency,
        receiver_currency: pr.currency,
        rate: conversion.rate,
      };
    }

    const updateData: any = {
      transaction_id: result.data.transaction_id,
      client_operator: result.data.client_operator,
    };

    if (result.data.client_email && result.data.client_email !== '') {
      updateData.client_email = result.data.client_email;
    }
    if (clientCountry) updateData.client_country = clientCountry;
    if (clientCurrency) updateData.client_currency = clientCurrency;

    const { data: updated, error: updErr } = await supabase
      .from('payment_requests')
      .update(updateData)
      .eq('id', pr.id)
      .select('id, reference, status')
      .single();

    if (updErr) {
      if (updErr.code === '23505') {
        return apiError('Cet ID de transaction a déjà été utilisé. Vérifiez votre SMS.', 409);
      }
      return apiError(`Erreur mise à jour : ${updErr.message}`, 500);
    }

    notifyReceiverPendingPayment(pr.id).catch((err) =>
      console.error('Erreur notifyReceiverPendingPayment (non bloquant):', err)
    );

    return apiSuccess({
      message: 'Paiement soumis. En attente de vérification.',
      payment_request: updated,
      conversion: conversionDetails,
    });
  } catch (error: any) {
    console.error('Erreur API Payment Request Submit:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
