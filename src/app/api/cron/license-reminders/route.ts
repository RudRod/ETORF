import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { notifyLicenseReminder } from '@/lib/email/notify';
import { apiSuccess, apiError } from '@/lib/api/response';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const expectedSecret = `Bearer ${process.env.CRON_SECRET}`;
  if (authHeader !== expectedSecret) {
    // Ne jamais logger le secret fourni
    console.warn('[Cron LicenseReminders] Unauthorized attempt');
    return apiError('Non autorisé', 401);
  }

  try {
    const supabase = createAdminClient() as any;
    const { data: reminders, error } = await supabase.rpc('fn_process_due_license_reminders');

    if (error) {
      console.error('[Cron LicenseReminders] DB error');
      return apiError('Erreur interne', 500);
    }

    const processed: any[] = [];

    for (const reminder of reminders || []) {
      try {
        await notifyLicenseReminder(reminder.receiver_id, reminder.kind);
        await supabase.rpc('fn_mark_reminder_sent', { p_reminder_id: reminder.reminder_id });
        processed.push({ id: reminder.reminder_id, status: 'sent' });
      } catch (err: any) {
        console.error(`[Cron LicenseReminders] Error ${reminder.reminder_id}`);
        await supabase.rpc('fn_mark_reminder_failed', {
          p_reminder_id: reminder.reminder_id,
          p_error: 'Notification failed',
        });
        processed.push({ id: reminder.reminder_id, status: 'failed' });
      }
    }

    return apiSuccess({
      message: `Traitement terminé. ${processed.length} rappel(s) traité(s).`,
      processed,
    });
  } catch (error: any) {
    console.error('[Cron LicenseReminders] Error');
    return apiError('Erreur interne', 500);
  }
}
