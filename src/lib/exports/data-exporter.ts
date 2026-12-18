import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

// =====================================================================
// Types
// =====================================================================

export interface ExportOptions {
  receiverId: string;
  format: 'csv' | 'json';
  periodStart?: string; // ISO
  periodEnd?: string;   // ISO
}

export interface ExportResult {
  content: string; // CSV (string) ou JSON (stringifié)
  mimeType: string;
  filename: string;
  stats: {
    transactions: number;
    receipts: number;
    sms: number;
    disputes: number;
  };
}

// =====================================================================
// Helpers CSV
// =====================================================================

function csvEscape(value: any): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function csvRow(values: any[]): string {
  return values.map(csvEscape).join(',');
}

// =====================================================================
// Export CSV
// =====================================================================

async function exportCsv(
  supabase: any,
  options: ExportOptions
): Promise<ExportResult> {
  const lines: string[] = [];

  // ===================================================================
  // 1. TRANSACTIONS (payment_requests)
  // ===================================================================
  let txQuery = supabase
    .from('payment_requests')
    .select(
      `reference, amount_expected, currency, status, created_at, submitted_at,
       validated_at, transaction_id, client_operator, client_phone, client_email,
       delivery_confirmation_required, delivery_max_time_hours, delivery_deadline_at,
       delivery_concluded_at, delivery_conclusion_type,
       offers(name)`
    )
    .eq('receiver_id', options.receiverId)
    .order('created_at', { ascending: false });

  if (options.periodStart) txQuery = txQuery.gte('created_at', options.periodStart);
  if (options.periodEnd) txQuery = txQuery.lte('created_at', options.periodEnd);

  const { data: transactions } = await txQuery.limit(5000);

  lines.push('# TRANSACTIONS');
  lines.push(
    csvRow([
      'reference',
      'offer_name',
      'amount_expected',
      'currency',
      'status',
      'created_at',
      'submitted_at',
      'validated_at',
      'transaction_id',
      'client_operator',
      'client_phone',
      'client_email',
      'delivery_confirmation_required',
      'delivery_max_time_hours',
      'delivery_deadline_at',
      'delivery_concluded_at',
      'delivery_conclusion_type',
    ])
  );

  for (const tx of transactions || []) {
    lines.push(
      csvRow([
        tx.reference,
        (tx as any).offers?.name || '',
        tx.amount_expected,
        tx.currency,
        tx.status,
        tx.created_at,
        tx.submitted_at,
        tx.validated_at,
        tx.transaction_id,
        tx.client_operator,
        tx.client_phone,
        tx.client_email,
        tx.delivery_confirmation_required,
        tx.delivery_max_time_hours,
        tx.delivery_deadline_at,
        tx.delivery_concluded_at,
        tx.delivery_conclusion_type,
      ])
    );
  }

  lines.push('');
  lines.push('');

  // ===================================================================
  // 2. REÇUS
  // ===================================================================
  const { data: receipts } = await supabase
    .from('receipts')
    .select(
      `receipt_number, amount, currency, offer_name, receiver_name,
       issued_at, client_email, client_phone, revoked, revoked_at, revoked_reason`
    )
    .eq('receiver_id', options.receiverId)
    .order('issued_at', { ascending: false })
    .limit(5000);

  lines.push('# RECEIPTS');
  lines.push(
    csvRow([
      'receipt_number',
      'amount',
      'currency',
      'offer_name',
      'receiver_name',
      'issued_at',
      'client_email',
      'client_phone',
      'revoked',
      'revoked_at',
      'revoked_reason',
    ])
  );

  for (const r of receipts || []) {
    lines.push(
      csvRow([
        r.receipt_number,
        r.amount,
        r.currency,
        r.offer_name,
        r.receiver_name,
        r.issued_at,
        r.client_email,
        r.client_phone,
        r.revoked,
        r.revoked_at,
        r.revoked_reason,
      ])
    );
  }

  lines.push('');
  lines.push('');

  // ===================================================================
  // 3. SMS (seulement ceux non purgés)
  // ===================================================================
  const { data: smsEvents } = await supabase
    .from('sms_events')
    .select(
      `raw_sms, sender_id, parsed_operator, parsed_amount, parsed_reference,
       parsed_datetime, parsed_transaction_id, match_score, matched_request_id,
       processed, created_at, purged_at`
    )
    .eq('receiver_id', options.receiverId)
    .is('purged_at', null)
    .order('created_at', { ascending: false })
    .limit(5000);

  lines.push('# SMS_EVENTS');
  lines.push(
    csvRow([
      'raw_sms',
      'sender_id',
      'parsed_operator',
      'parsed_amount',
      'parsed_reference',
      'parsed_datetime',
      'parsed_transaction_id',
      'match_score',
      'matched_request_id',
      'processed',
      'created_at',
    ])
  );

  for (const s of smsEvents || []) {
    lines.push(
      csvRow([
        s.raw_sms,
        s.sender_id,
        s.parsed_operator,
        s.parsed_amount,
        s.parsed_reference,
        s.parsed_datetime,
        s.parsed_transaction_id,
        s.match_score,
        s.matched_request_id,
        s.processed,
        s.created_at,
      ])
    );
  }

  lines.push('');
  lines.push('');

  // ===================================================================
  // 4. LITIGES
  // ===================================================================
  const { data: disputes } = await supabase
    .from('disputes')
    .select(
      `case_type, status, opened_by, opened_at, escalated_at, escalated_reason,
       resolution, resolution_code, resolved_at,
       payment_requests(reference)`
    )
    .eq('receiver_id', options.receiverId)
    .order('opened_at', { ascending: false })
    .limit(1000);

  lines.push('# DISPUTES');
  lines.push(
    csvRow([
      'reference',
      'case_type',
      'status',
      'opened_by',
      'opened_at',
      'escalated_at',
      'escalated_reason',
      'resolution',
      'resolution_code',
      'resolved_at',
    ])
  );

  for (const d of disputes || []) {
    lines.push(
      csvRow([
        (d as any).payment_requests?.reference || '',
        d.case_type,
        d.status,
        d.opened_by,
        d.opened_at,
        d.escalated_at,
        d.escalated_reason,
        d.resolution,
        d.resolution_code,
        d.resolved_at,
      ])
    );
  }

  const content = lines.join('\n');
  const dateStr = new Date().toISOString().slice(0, 10);

  return {
    content,
    mimeType: 'text/csv; charset=utf-8',
    filename: `etorf-export-${options.receiverId.slice(0, 8)}-${dateStr}.csv`,
    stats: {
      transactions: (transactions || []).length,
      receipts: (receipts || []).length,
      sms: (smsEvents || []).length,
      disputes: (disputes || []).length,
    },
  };
        }

// =====================================================================
// Export JSON
// =====================================================================

async function exportJson(
  supabase: any,
  options: ExportOptions
): Promise<ExportResult> {
  // 1. Transactions
  let txQuery = supabase
    .from('payment_requests')
    .select(
      `reference, amount_expected, currency, status, created_at, submitted_at,
       validated_at, transaction_id, client_operator, client_phone, client_email,
       delivery_confirmation_required, delivery_max_time_hours, delivery_deadline_at,
       delivery_concluded_at, delivery_conclusion_type,
       offers(name)`
    )
    .eq('receiver_id', options.receiverId)
    .order('created_at', { ascending: false });

  if (options.periodStart) txQuery = txQuery.gte('created_at', options.periodStart);
  if (options.periodEnd) txQuery = txQuery.lte('created_at', options.periodEnd);

  const { data: transactions } = await txQuery.limit(5000);

  // 2. Reçus
  const { data: receipts } = await supabase
    .from('receipts')
    .select(
      `receipt_number, amount, currency, offer_name, receiver_name,
       issued_at, client_email, client_phone, revoked, revoked_at, revoked_reason`
    )
    .eq('receiver_id', options.receiverId)
    .order('issued_at', { ascending: false })
    .limit(5000);

  // 3. SMS (non purgés)
  const { data: smsEvents } = await supabase
    .from('sms_events')
    .select(
      `raw_sms, sender_id, parsed_operator, parsed_amount, parsed_reference,
       parsed_datetime, parsed_transaction_id, match_score, matched_request_id,
       processed, created_at`
    )
    .eq('receiver_id', options.receiverId)
    .is('purged_at', null)
    .order('created_at', { ascending: false })
    .limit(5000);

  // 4. Litiges
  const { data: disputes } = await supabase
    .from('disputes')
    .select(
      `case_type, status, opened_by, opened_at, escalated_at, escalated_reason,
       resolution, resolution_code, resolved_at,
       payment_requests(reference)`
    )
    .eq('receiver_id', options.receiverId)
    .order('opened_at', { ascending: false })
    .limit(1000);

  // 5. Receveur (infos générales)
  const { data: receiver } = await supabase
    .from('fund_receivers')
    .select('display_name, kind, tier, created_at')
    .eq('id', options.receiverId)
    .single();

  const exportData = {
    exported_at: new Date().toISOString(),
    etorf_version: '1.0',
    receiver: receiver || null,
    period: {
      start: options.periodStart || null,
      end: options.periodEnd || null,
    },
    stats: {
      transactions: (transactions || []).length,
      receipts: (receipts || []).length,
      sms: (smsEvents || []).length,
      disputes: (disputes || []).length,
    },
    transactions: (transactions || []).map((tx: any) => ({
      reference: tx.reference,
      offer_name: tx.offers?.name || null,
      amount_expected: Number(tx.amount_expected),
      currency: tx.currency,
      status: tx.status,
      created_at: tx.created_at,
      submitted_at: tx.submitted_at,
      validated_at: tx.validated_at,
      transaction_id: tx.transaction_id,
      client_operator: tx.client_operator,
      client_phone: tx.client_phone,
      client_email: tx.client_email,
      delivery_confirmation_required: tx.delivery_confirmation_required,
      delivery_max_time_hours: tx.delivery_max_time_hours,
      delivery_deadline_at: tx.delivery_deadline_at,
      delivery_concluded_at: tx.delivery_concluded_at,
      delivery_conclusion_type: tx.delivery_conclusion_type,
    })),
    receipts: receipts || [],
    sms_events: smsEvents || [],
    disputes: (disputes || []).map((d: any) => ({
      reference: d.payment_requests?.reference || null,
      case_type: d.case_type,
      status: d.status,
      opened_by: d.opened_by,
      opened_at: d.opened_at,
      escalated_at: d.escalated_at,
      escalated_reason: d.escalated_reason,
      resolution: d.resolution,
      resolution_code: d.resolution_code,
      resolved_at: d.resolved_at,
    })),
  };

  const dateStr = new Date().toISOString().slice(0, 10);

  return {
    content: JSON.stringify(exportData, null, 2),
    mimeType: 'application/json; charset=utf-8',
    filename: `etorf-export-${options.receiverId.slice(0, 8)}-${dateStr}.json`,
    stats: {
      transactions: (transactions || []).length,
      receipts: (receipts || []).length,
      sms: (smsEvents || []).length,
      disputes: (disputes || []).length,
    },
  };
}

// =====================================================================
// Fonction principale — export unifié
// =====================================================================

export async function exportReceiverData(
  options: ExportOptions
): Promise<ExportResult> {
  const supabase = createAdminClient() as any;

  if (options.format === 'csv') {
    return await exportCsv(supabase, options);
  }
  return await exportJson(supabase, options);
}

// =====================================================================
// Purge des SMS après export
// =====================================================================

/**
 * Purge les SMS d'un receiver (anonymise le raw_sms + marque purged_at).
 * Appelée après que le receveur a téléchargé son export.
 *
 * ⚠️ Une fois purgés, les SMS ne peuvent plus être exportés.
 */
export async function purgeReceiverSms(receiverId: string): Promise<{
  purged: number;
}> {
  const supabase = createAdminClient() as any;

  // Récupérer les IDs des SMS non purgés
  const { data: toPurge } = await supabase
    .from('sms_events')
    .select('id')
    .eq('receiver_id', receiverId)
    .is('purged_at', null)
    .limit(5000);

  if (!toPurge || toPurge.length === 0) {
    return { purged: 0 };
  }

  const ids = toPurge.map((r: any) => r.id);

  // Purger (anonymiser le raw_sms + vider les champs sensibles)
  const { error } = await supabase
    .from('sms_events')
    .update({
      raw_sms: '[PURGÉ]',
      sender_id: null,
      parsed_amount: null,
      parsed_sender_number: null,
      parsed_balance: null,
      purged_at: new Date().toISOString(),
    })
    .in('id', ids);

  if (error) {
    throw new Error(`Erreur purge SMS : ${error.message}`);
  }

  return { purged: ids.length };
    }
