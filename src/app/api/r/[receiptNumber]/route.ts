import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';

export async function GET(
  req: NextRequest,
  { params }: { params: { receiptNumber: string } }
) {
  try {
    const supabase = createAdminClient() as any;

    const { data: receipt, error } = await supabase
      .from('receipts')
      .select(
        'receipt_number, amount, currency, offer_name, receiver_name, issued_at, revoked, revoked_reason'
      )
      .eq('receipt_number', params.receiptNumber)
      .single();

    if (error || !receipt) {
      return apiError('Reçu introuvable', 404);
    }

    return apiSuccess({ receipt });
  } catch (error: any) {
    console.error('Erreur API Receipt:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
