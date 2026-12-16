import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { notifyLicenseReminder } from '@/lib/email/notify';
import { apiSuccess, apiError } from '@/lib/api/response';

export async function GET(req: NextRequest) {
  // Vérification du secret cron
  const authHeader = req.headers.get('authorization');
  const expectedSecret = `Bearer ${process.env.CRON_SECRET}`;
  if (authHeader !== expectedSecret) {
    return apiError('Non autorisé', 401);
  }

  try {
    const supabase = createAdminClient() as any;

    // Récupérer les rappels échus
    const { data: reminders, error } = await supabase.rpc('fn_process_due_license_reminders');

    if (error) {
      console.error('Erreur fn_process_due_license_reminders:', error);
      return apiError(error.message, 500);
    }

    const processed: any[] = [];

    for (const reminder of reminders || []) {
      try {
        await notifyLicenseReminder(reminder.receiver_id, reminder.kind);

        await supabase.rpc('fn_mark_reminder_sent', {
          p_reminder_id: reminder.reminder_id,
        });

        processed.push({ id: reminder.reminder_id, status: 'sent' });
      } catch (err: any) {
        console.error(`Erreur traitement rappel ${reminder.reminder_id}:`, err);

        await supabase.rpc('fn_mark_reminder_failed', {
          p_reminder_id: reminder.reminder_id,
          p_error: err.message,
        });

        processed.push({ id: reminder.reminder_id, status: 'failed', error: err.message });
      }
    }

    return apiSuccess({
      message: `Traitement terminé. ${processed.length} rappel(s) traité(s).`,
      processed,
    });
  } catch (error: any) {
    console.error('Erreur API Cron License Reminders:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
