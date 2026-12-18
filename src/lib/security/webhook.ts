import 'server-only';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';

// =====================================================================
// Signature HMAC
// =====================================================================

export function signWebhookPayload(payload: string, secretKey: string): string {
  return crypto.createHmac('sha256', secretKey).update(payload).digest('hex');
}

export function verifyWebhookSignature(
  payload: string,
  signature: string,
  secretKey: string
): boolean {
  const expected = signWebhookPayload(payload, secretKey);
  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expected, 'hex')
    );
  } catch {
    return false;
  }
}

// =====================================================================
// Types
// =====================================================================

export interface WebhookPayload {
  event: 'payment.validated' | 'payout.paid' | 'delivery.concluded';
  timestamp: string;
  data: {
    reference: string;
    amount: number;
    currency: string;
    offer_name?: string;
    validated_at: string;
    receipt_number?: string;
    receipt_url?: string;
    transaction_id?: string;
    client_email?: string;
    [key: string]: any;
  };
}

// =====================================================================
// Envoi + log
// =====================================================================

export async function sendWebhook(
  receiverId: string,
  payload: WebhookPayload,
  paymentRequestId?: string
): Promise<{ sent: boolean; error?: string; status?: number }> {
  const supabase = createAdminClient() as any;
  const startTime = Date.now();

  // 1. Récupérer l'URL + la clé secrète
  const { data: receiver } = await supabase
    .from('fund_receivers')
    .select(
      `id, display_name, public_key,
       projects(webhook_url, secret_key_hash),
       freelance_sellers(webhook_url, secret_key_hash)`
    )
    .eq('id', receiverId)
    .single();

  if (!receiver) {
    return { sent: false, error: 'Receiver introuvable' };
  }

  const source = (receiver as any).projects || (receiver as any).freelance_sellers;
  const webhookUrl = source?.webhook_url;

  if (!webhookUrl) {
    return { sent: false, error: 'no_webhook_configured' };
  }

  const secretKeyHash = source?.secret_key_hash;
  if (!secretKeyHash) {
    return { sent: false, error: 'no_secret_key' };
  }

  // 2. Sérialiser + signer
  const payloadStr = JSON.stringify(payload);
  const signature = signWebhookPayload(payloadStr, secretKeyHash);

  // 3. Envoyer
  let statusCode: number | null = null;
  let success = false;
  let errorMessage: string | null = null;

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-ETORF-Signature': signature,
        'X-ETORF-Event': payload.event,
        'X-ETORF-Timestamp': payload.timestamp,
        'User-Agent': 'ETORF-Webhook/1.0',
      },
      body: payloadStr,
      signal: AbortSignal.timeout(10000),
    });

    statusCode = res.status;
    success = res.ok;
    if (!res.ok) errorMessage = `HTTP ${res.status}`;
  } catch (err: any) {
    errorMessage = err.message;
    console.error('[Webhook] Erreur envoi:', err);
  }

  // 4. Log dans webhook_logs (toujours, succès ou échec)
  const durationMs = Date.now() - startTime;

  try {
    await supabase.from('webhook_logs').insert({
      receiver_id: receiverId,
      payment_request_id: paymentRequestId || null,
      event: payload.event,
      url: webhookUrl,
      payload,
      signature,
      status_code: statusCode,
      success,
      error_message: errorMessage,
      duration_ms: durationMs,
    });
  } catch (logErr) {
    console.error('[Webhook] Erreur log:', logErr);
    // Non bloquant
  }

  return {
    sent: success,
    status: statusCode || undefined,
    error: errorMessage || undefined,
  };
}

// =====================================================================
// Helper : construire le payload depuis un payment_request
// =====================================================================

export async function buildPaymentValidatedPayload(
  paymentRequestId: string
): Promise<WebhookPayload | null> {
  const supabase = createAdminClient() as any;

  const { data: pr } = await supabase
    .from('payment_requests')
    .select(
      `reference, amount_expected, currency, validated_at, transaction_id,
       client_email,
       offers(name),
       receipts(receipt_number)`
    )
    .eq('id', paymentRequestId)
    .single();

  if (!pr) return null;

  const receiptNumber = (pr as any).receipts?.receipt_number;

  return {
    event: 'payment.validated',
    timestamp: new Date().toISOString(),
    data: {
      reference: pr.reference,
      amount: Number(pr.amount_expected),
      currency: pr.currency,
      offer_name: (pr as any).offers?.name || 'Offre',
      validated_at: pr.validated_at || new Date().toISOString(),
      receipt_number: receiptNumber,
      receipt_url: receiptNumber
        ? `${process.env.NEXT_PUBLIC_APP_URL || 'https://etorf.vercel.app'}/r/${receiptNumber}`
        : undefined,
      transaction_id: pr.transaction_id || undefined,
      client_email: pr.client_email || undefined,
    },
  };
}
