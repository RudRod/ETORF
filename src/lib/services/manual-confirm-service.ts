import { createAdminClient } from '@/lib/supabase/admin';
import { ManualConfirmInput } from '@/lib/api/schemas/manual-confirm';

// Opérateurs connus + mots-clés (dictionnaire générique)
const OPERATOR_KEYWORDS: Record<string, string[]> = {
  MTN: ['mtn', 'moov', 'mobile money', 'momo'],
  Moov: ['moov', 'flooz', 'moov money'],
  Celtiis: ['celtiis', 'celtis'],
  Wave: ['wave'],
};

// Parse un SMS pour extraire montant, date, opérateur, référence
export function parseSms(rawSms: string): {
  amount?: number;
  datetime?: string;
  operator?: string;
  reference?: string;
  transaction_id?: string;
} {
  const result: any = {};
  const text = rawSms.toLowerCase();

  // Montant : chercher un nombre suivi de FCFA / XOF / F CFA
  const amountMatch = rawSms.match(/(\d[\d\s.,]*)\s*(fcfa|xof|f\s*cfa)/i);
  if (amountMatch) {
    const cleaned = amountMatch[1].replace(/[\s.,]/g, '');
    result.amount = parseInt(cleaned, 10);
  }

  // Opérateur : chercher dans le dictionnaire
  for (const [op, keywords] of Object.entries(OPERATOR_KEYWORDS)) {
    if (keywords.some((kw) => text.includes(kw))) {
      result.operator = op;
      break;
    }
  }

  // Date : chercher un pattern date (jj/mm/yyyy ou yyyy-mm-dd)
  const dateMatch = rawSms.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (dateMatch) {
    const [_, d, m, y] = dateMatch;
    const year = y.length === 2 ? '20' + y : y;
    result.datetime = `${year}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T00:00:00Z`;
  }

  // Référence : chercher un pattern de 6 ou 8 chiffres isolé
  const refMatch = rawSms.match(/\b(\d{6,8})\b/);
  if (refMatch) {
    result.reference = refMatch[1];
  }

  // ID transaction : chercher après "ID", "TX", "Ref", "Trans"
  const txMatch = rawSms.match(/(?:id|tx|ref|trans)[\s:]*([a-z0-9]{4,})/i);
  if (txMatch) {
    result.transaction_id = txMatch[1];
  }

  return result;
}

export async function manualConfirmPayment(
  requestId: string,
  data: ManualConfirmInput,
  receiverAccountId: string
) {
  const supabase = createAdminClient() as any;

  // 1. Récupérer la demande
  const { data: pr, error } = await supabase
    .from('payment_requests')
    .select('id, receiver_id, status, fund_receivers(account_id)')
    .eq('id', requestId)
    .single();

  if (error || !pr) throw new Error('Demande introuvable');

  // 2. Vérifier que le user est bien le receveur
  if ((pr as any).fund_receivers.account_id !== receiverAccountId) {
    throw new Error('Non autorisé');
  }

  // 3. Statut autorisé
  if (!['paid_pending_verif', 'verifying', 'pending_manual'].includes(pr.status)) {
    throw new Error(`Statut incompatible : ${pr.status}`);
  }

  // 4. Appeler la fonction SQL de validation
  const { data: result, error: valErr } = await supabase.rpc('fn_validate_manual_payment', {
    p_request_id: requestId,
    p_amount_ok: data.amount_ok,
    p_datetime_ok: data.datetime_ok,
    p_operator_ok: data.operator_ok,
    p_confirmed_by: receiverAccountId,
  });

  if (valErr) throw new Error(`Erreur validation : ${valErr.message}`);

  // 5. Si validé, récupérer le reçu (créé automatiquement par le trigger)
  let receipt = null;
  if (result.validated) {
    const { data: prUpdated } = await supabase
      .from('payment_requests')
      .select('receipt_id, receipts(receipt_number, qr_payload)')
      .eq('id', requestId)
      .single();

    receipt = (prUpdated as any)?.receipts || null;
  }

  return {
    ...result,
    receipt,
  };
}

export async function pasteSmsAndConfirm(
  requestId: string,
  rawSms: string,
  receiverAccountId: string
) {
  const parsed = parseSms(rawSms);

  // On considère que le receveur colle le SMS comme une confirmation automatique
  // des 3 points (si tous les champs sont trouvés)
  const amountOk = parsed.amount !== undefined;
  const datetimeOk = parsed.datetime !== undefined;
  const operatorOk = parsed.operator !== undefined;

  return await manualConfirmPayment(
    requestId,
    {
      amount_ok: amountOk,
      datetime_ok: datetimeOk,
      operator_ok: operatorOk,
    },
    receiverAccountId
  );
}
