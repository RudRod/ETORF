import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { purgeReceiverSms } from '@/lib/exports/data-exporter';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

const purgeSchema = z.object({
  receiver_id: z.string().uuid('Receiver ID invalide'),
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'Confirmation obligatoire pour purger' }),
  }),
});

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = purgeSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const { receiver_id } = result.data;

    // Vérifier la propriété
    const supabase = createAdminClient() as any;
    const { data: receiver } = await supabase
      .from('fund_receivers')
      .select('account_id, display_name')
      .eq('id', receiver_id)
      .single();

    if (!receiver) return apiError('Receiver introuvable', 404);
    if (receiver.account_id !== user.account_id && user.role !== 'admin') {
      return apiError('Non autorisé', 403);
    }

    // Purger les SMS
    const result2 = await purgeReceiverSms(receiver_id);

    // Log audit
    await supabase.from('audit_log').insert({
      actor_type: 'account',
      actor_id: user.account_id,
      action: 'sms.purged',
      target_table: 'sms_events',
      target_id: receiver_id,
      after: {
        purged_count: result2.purged,
        receiver_display_name: receiver.display_name,
      },
    });

    return apiSuccess({
      message: `${result2.purged} SMS purgé(s) définitivement`,
      purged_count: result2.purged,
    });
  } catch (error: any) {
    console.error('Erreur API Export Purge:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
