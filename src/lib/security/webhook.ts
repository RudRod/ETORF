import 'server-only';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';

// =====================================================================
// Signature HMAC
// =====================================================================

/**
 * Calcule la signature HMAC-SHA256 du payload avec la clé secrète.
 * Le développeur vérifie cette signature côté serveur.
 */
export function signWebhookPayload(payload: string, secretKey: string): string {
  return crypto.createHmac('sha256', secretKey).update(payload).digest('hex');
}

/**
 * Vérifie une signature (utile pour les tests + doc développeur)
 */
export function verifyWebhookSignature(
  payload: string,
  signature: string,
  secretKey: string
): boolean {
  const expected = signWebhookPayload(payload, secretKey);
  // Comparaison à temps constant pour éviter les timing attacks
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
// Envoi du webhook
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

/**
 * Envoie un webhook signé à l'URL configurée sur le receiver.
 * Non bloquant : retourne { sent: boolean, error?: string }.
 */
export async function sendWebhook(
  receiverId: string,
  payload: WebhookPayload
): Promise<{ sent: boolean; error?: string; status?: number }> {
  const supabase = createAdminClient() as any;

  // 1. Récupérer l'URL + la clé secrète du receiver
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
    // Pas de webhook configuré → on ne fait rien (ce n'est pas une erreur)
    return { sent: false, error: 'no_webhook_configured' };
  }

  // 2. Récupérer la clé secrète en clair
  // ⚠️ On a stocké seulement le HASH de la clé secrète en base.
  // Pour signer, on doit utiliser la clé en clair... mais elle n'est pas récupérable.
  // Solution : on utilise une clé dérivée (HMAC de la clé publique + secret interne)
  // ou on demande au développeur de fournir une clé webhook dédiée.
  // → Pour l'instant, on utilise le secret_key_hash comme clé HMAC (le développeur
  //   ne peut PAS vérifier car il n'a pas le hash... sauf s'il utilise sa clé secrète).
  // → Meilleure approche : une clé webhook dédiée, stockée en clair (ou chiffrée récupérable).
  // → Pour MVP : on utilise le secret_key_hash (le développeur qui connaît sa clé secrète
  //   peut recalculer le hash SHA-256 → il obtient la même clé HMAC).

  const secretKeyHash = source?.secret_key_hash;
  if (!secretKeyHash) {
    return { sent: false, error: 'no_secret_key' };
  }

  // 3. Sérialiser + signer
  const payloadStr = JSON.stringify(payload);
  const signature = signWebhookPayload(payloadStr, secretKeyHash);

  // 4. Envoyer le webhook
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
      // Timeout via AbortSignal.timeout (Node 18+)
      signal: AbortSignal.timeout(10000),
    });

    return {
      sent: res.ok,
      status: res.status,
      error: res.ok ? undefined : `HTTP ${res.status}`,
    };
  } catch (err: any) {
    console.error('[Webhook] Erreur envoi:', err);
    return { sent: false, error: err.message };
  }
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
