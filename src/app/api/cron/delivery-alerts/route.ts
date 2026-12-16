import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  notifyDeliveryFinalAlert,
  notifyDeliveryConcluded,
} from '@/lib/email/notify';
import { apiSuccess, apiError } from '@/lib/api/response';

/**
 * Cron horaire — 2 missions :
 *
 * 1. Envoyer les alertes finales de livraison (deadline - 5 min)
 *    → source : table delivery_alerts_queue
 *
 * 2. Clôturer automatiquement les transactions dont deadline + 12h est dépassé
 *    sans litige ouvert, puis notifier les 2 parties.
 *    → source : payment_requests (marqueur auto_close_notified_at)
 */

export async function GET(req: NextRequest) {
  // -----------------------------------------------------------------
  // Authentification cron
  // -----------------------------------------------------------------
  const authHeader = req.headers.get('authorization');
  const expectedSecret = `Bearer ${process.env.CRON_SECRET}`;
  if (authHeader !== expectedSecret) {
    return apiError('Non autorisé', 401);
  }

  const supabase = createAdminClient() as any;
  const summary = {
    final_alerts_processed: 0,
    final_alerts_sent: 0,
    final_alerts_failed: 0,
    auto_closed: 0,
    auto_close_notified: 0,
    auto_close_notification_failed: 0,
  };
  const details: any[] = [];

  try {
    // ================================================================
    // MISSION 1 — Alertes finales (deadline - 5 min)
    // ================================================================
    const { data: dueAlerts, error: dueErr } = await supabase.rpc(
      'fn_due_delivery_alerts'
    );

    if (dueErr) {
      console.error('[Cron] Erreur fn_due_delivery_alerts:', dueErr);
    } else if (Array.isArray(dueAlerts) && dueAlerts.length > 0) {
      summary.final_alerts_processed = dueAlerts.length;

      for (const alert of dueAlerts) {
        try {
          const result = await notifyDeliveryFinalAlert(alert.payment_request_id);

          if (result.sent) {
            await supabase
              .from('delivery_alerts_queue')
              .update({
                status: 'sent',
                sent_at: new Date().toISOString(),
              })
              .eq('id', alert.alert_id);

            summary.final_alerts_sent += 1;
          } else {
            await supabase
              .from('delivery_alerts_queue')
              .update({
                retry_count: (alert.retry_count || 0) + 1,
                error_message: result.reason || 'no_recipient',
              })
              .eq('id', alert.alert_id);

            summary.final_alerts_failed += 1;
          }
        } catch (err: any) {
          console.error(
            `[Cron] Erreur alerte finale ${alert.alert_id}:`,
            err
          );

          await supabase
            .from('delivery_alerts_queue')
            .update({
              retry_count: (alert.retry_count || 0) + 1,
              error_message: err.message,
            })
            .eq('id', alert.alert_id);

          summary.final_alerts_failed += 1;
        }
      }
    }

    // ================================================================
    // MISSION 2 — Clôture automatique après deadline + 12h sans litige
    // ================================================================

    // 2a. Exécuter la fonction SQL de clôture
    const { data: closedCount, error: closeErr } = await supabase.rpc(
      'fn_auto_close_deliveries'
    );

    if (closeErr) {
      console.error('[Cron] Erreur fn_auto_close_deliveries:', closeErr);
    } else {
      summary.auto_closed = closedCount || 0;
    }

    // 2b. Notifier les transactions clôturées auto qui n'ont pas encore été notifiées
    //     (marqueur persistant → aucune fenêtre de temps fragile)
    const { data: toNotify, error: toNotifyErr } = await supabase
      .from('payment_requests')
      .select('id, reference')
      .eq('delivery_conclusion_type', 'auto_closed')
      .is('auto_close_notified_at', null)
      .order('delivery_concluded_at', { ascending: true })
      .limit(50);

    if (toNotifyErr) {
      console.error('[Cron] Erreur récupération à notifier:', toNotifyErr);
    } else if (Array.isArray(toNotify) && toNotify.length > 0) {
      for (const pr of toNotify) {
        try {
          const result = await notifyDeliveryConcluded(pr.id, 'auto_closed');

          if (result.sent) {
            await supabase
              .from('payment_requests')
              .update({ auto_close_notified_at: new Date().toISOString() })
              .eq('id', pr.id);

            summary.auto_close_notified += 1;
            details.push({
              kind: 'auto_close_notified',
              reference: pr.reference,
              recipients: result.results,
            });
          } else {
            // On ne marque pas comme notifié → retry au prochain cron
            summary.auto_close_notification_failed += 1;
            details.push({
              kind: 'auto_close_notification_failed',
              reference: pr.reference,
              reason: result.reason || 'no_recipient',
            });
          }
        } catch (err: any) {
          console.error(
            `[Cron] Erreur notification clôture ${pr.reference}:`,
            err
          );
          summary.auto_close_notification_failed += 1;
          details.push({
            kind: 'auto_close_notification_error',
            reference: pr.reference,
            error: err.message,
          });
        }
      }
    }

    // ================================================================
    // Réponse finale
    // ================================================================
    return apiSuccess({
      message: 'Cron delivery-alerts terminé',
      summary,
      details,
    });
  } catch (error: any) {
    console.error('[Cron] Erreur API Delivery Alerts:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
  }
