import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const expectedSecret = `Bearer ${process.env.CRON_SECRET}`;
  if (authHeader !== expectedSecret) {
    return apiError('Non autorisé', 401);
  }

  try {
    const supabase = createAdminClient() as any;

    // 1. Expirer les demandes dépassées
    const { data: expiredCount, error: expErr } = await supabase.rpc(
      'fn_expire_stale_payment_requests'
    );

    if (expErr) {
      console.error('Erreur fn_expire_stale_payment_requests:', expErr);
    }

    // 2. Purger les SMS anciens (> 90 jours)
    const { data: purgedSms, error: purgeErr } = await supabase
      .from('sms_events')
      .update({ raw_sms: '[PURGÉ]', purged_at: new Date().toISOString() })
      .lt('synced_at', new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString())
      .is('purged_at', null);

    return apiSuccess({
      message: 'Purge terminée',
      expired_payment_requests: expiredCount || 0,
      purged_sms: Array.isArray(purgedSms) ? purgedSms.length : 0,
    });
  } catch (error: any) {
    console.error('Erreur API Cron Purge Expired:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
