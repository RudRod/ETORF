import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { notifyReceiverPendingPayment } from '@/lib/email/notify';

const submitSchema = z.object({
  transaction_id: z.string().min(4, 'ID de transaction requis').max(100),
  client_operator: z.string().min(2, 'Opérateur requis').max(50),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    const body = await req.json();
    const result = submitSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;

    const { data: pr, error } = await supabase
      .from('payment_requests')
      .select('id, status, expires_at, receiver_id')
      .eq('reference', params.ref)
      .single();

    if (error || !pr) return apiError('Demande introuvable', 404);

    if (pr.status !== 'awaiting_payment') {
      return apiError(`Cette demande n'est plus en attente de paiement (statut : ${pr.status})`, 409);
    }

    if (new Date(pr.expires_at) < new Date()) {
      return apiError('Cette demande a expiré', 410);
    }

    const { data: updated, error: updErr } = await supabase
      .from('payment_requests')
      .update({
        transaction_id: result.data.transaction_id,
        client_operator: result.data.client_operator,
      })
      .eq('id', pr.id)
      .select('id, reference, status')
      .single();

    if (updErr) {
      if (updErr.code === '23505') {
        return apiError(
          'Cet ID de transaction a déjà été utilisé. Vérifiez votre SMS.',
          409
        );
      }
      return apiError(`Erreur mise à jour : ${updErr.message}`, 500);
    }

    // Notifier le receveur (non bloquant)
    notifyReceiverPendingPayment(pr.id).catch((err) =>
      console.error('Erreur notifyReceiverPendingPayment (non bloquant):', err)
    );

    return apiSuccess({
      message: 'Paiement soumis. En attente de vérification.',
      payment_request: updated,
    });
  } catch (error: any) {
    console.error('Erreur API Payment Request Submit:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
