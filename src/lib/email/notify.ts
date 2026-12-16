import 'server-only';
import {
  sendEmail,
  paymentConfirmedEmail,
  paymentPendingEmail,
  disputeOpenedEmail,
  validationRequiredAlarmEmail,
  deliveryFinalAlertEmail,
  deliveryConcludedEmail,
} from './gmail';
import { createAdminClient } from '@/lib/supabase/admin';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://etorf.vercel.app';

// =====================================================================
// Email au receveur quand un client soumet un paiement
// + son d'alarme si l'offre nécessite une livraison manuelle
// =====================================================================
export async function notifyReceiverPendingPayment(paymentRequestId: string) {
  const supabase = createAdminClient() as any;

  const { data: pr } = await supabase
    .from('payment_requests')
    .select(
      `id, reference, amount_expected, currency, delivery_confirmation_required,
       offers(name, delivery_type, delivery_mechanism),
       fund_receivers(display_name, account_id, accounts(email, full_name))`
    )
    .eq('id', paymentRequestId)
    .single();

  if (!pr) return { sent: false, reason: 'not_found' };

  const receiverEmail = (pr as any).fund_receivers?.accounts?.email;
  if (!receiverEmail) return { sent: false, reason: 'no_email' };

  const offer = (pr as any).offers;
  const isManualDelivery =
    pr.delivery_confirmation_required ||
    (offer?.delivery_type === 'after_payment' && offer?.delivery_mechanism === 'manual');

  try {
    // Si livraison manuelle → alerte avec son d'alarme
    if (isManualDelivery) {
      await sendEmail({
        to: receiverEmail,
        subject: `🚨 ACTION REQUISE — Valider le paiement ${pr.reference}`,
        html: validationRequiredAlarmEmail({
          offerName: offer?.name || 'Offre',
          amount: Number(pr.amount_expected),
          currency: pr.currency,
          reference: pr.reference,
          paymentUrl: `${APP_URL}/receveur`,
          requiresDeliveryConfirmation: true,
        }),
      });
      return { sent: true, kind: 'validation_alarm' };
    }

    // Sinon → email normal
    await sendEmail({
      to: receiverEmail,
      subject: `⏳ Paiement à confirmer — ${pr.reference}`,
      html: paymentPendingEmail({
        offerName: offer?.name || 'Offre',
        amount: Number(pr.amount_expected),
        currency: pr.currency,
        reference: pr.reference,
        paymentUrl: `${APP_URL}/receveur`,
      }),
    });
    return { sent: true, kind: 'validation_normal' };
  } catch (err: any) {
    console.error('Erreur email notifyReceiverPendingPayment:', err);
    return { sent: false, reason: err.message };
  }
}

// =====================================================================
// Email au client quand un paiement est validé
// =====================================================================
export async function notifyClientPaymentConfirmed(paymentRequestId: string) {
  const supabase = createAdminClient() as any;

  const { data: pr } = await supabase
    .from('payment_requests')
    .select(
      `id, reference, amount_expected, currency, client_email, client_phone,
       delivery_confirmation_required, delivery_max_time_hours, delivery_deadline_at,
       offers(name),
       receipts(receipt_number)`
    )
    .eq('id', paymentRequestId)
    .single();

  if (!pr) return { sent: false, reason: 'not_found' };

  const clientEmail = pr.client_email;
  if (!clientEmail) return { sent: false, reason: 'no_email' };

  const receiptNumber = pr.receipts?.receipt_number || '';

  try {
    await sendEmail({
      to: clientEmail,
      subject: `✅ Paiement validé — ${pr.reference}`,
      html: paymentConfirmedEmail({
        offerName: pr.offers?.name || 'Offre',
        amount: Number(pr.amount_expected),
        currency: pr.currency,
        reference: pr.reference,
        receiptNumber,
        receiptUrl: `${APP_URL}/r/${receiptNumber}`,
        requiresDeliveryConfirmation: pr.delivery_confirmation_required || false,
        deliveryDeadlineAt: pr.delivery_deadline_at || null,
      }),
    });
    return { sent: true };
  } catch (err: any) {
    console.error('Erreur email notifyClientPaymentConfirmed:', err);
    return { sent: false, reason: err.message };
  }
}

// =====================================================================
// Email aux parties quand un litige est ouvert
// =====================================================================
export async function notifyDisputeOpened(disputeId: string) {
  const supabase = createAdminClient() as any;

  const { data: dispute } = await supabase
    .from('disputes')
    .select(
      `id, case_type, receiver_deadline_at,
       payment_requests(reference, fund_receivers(display_name, accounts(email)))`
    )
    .eq('id', disputeId)
    .single();

  if (!dispute) return { sent: false, reason: 'not_found' };

  const receiverEmail = (dispute as any).payment_requests?.fund_receivers?.accounts?.email;
  if (!receiverEmail) return { sent: false, reason: 'no_email' };

  try {
    await sendEmail({
      to: receiverEmail,
      subject: `⚖️ Litige ouvert — ${dispute.payment_requests?.reference || ''}`,
      html: disputeOpenedEmail({
        caseType: dispute.case_type,
        reference: dispute.payment_requests?.reference || '',
        receiverName: dispute.payment_requests?.fund_receivers?.display_name || '',
        reason: 'Le client a signalé un paiement non validé.',
      }),
    });
    return { sent: true };
  } catch (err: any) {
    console.error('Erreur email notifyDisputeOpened:', err);
    return { sent: false, reason: err.message };
  }
}

// =====================================================================
// Alerte finale de livraison (5 min avant deadline, 2 parties)
// =====================================================================
export async function notifyDeliveryFinalAlert(paymentRequestId: string) {
  const supabase = createAdminClient() as any;

  const { data: pr } = await supabase
    .from('payment_requests')
    .select(
      `id, reference, client_email, delivery_max_time_hours, delivery_deadline_at,
       offers(name),
       fund_receivers(display_name, accounts(email, full_name))`
    )
    .eq('id', paymentRequestId)
    .single();

  if (!pr) return { sent: false, reason: 'not_found' };

  const offerName = pr.offers?.name || 'Offre';
  const receiverEmail = (pr as any).fund_receivers?.accounts?.email;
  const receiverName = (pr as any).fund_receivers?.display_name || 'Receveur';
  const clientEmail = pr.client_email;

  const results: any[] = [];

  // Email au receveur
  if (receiverEmail) {
    try {
      await sendEmail({
        to: receiverEmail,
        subject: `⏰ URGENT — Confirmez la livraison (${pr.reference})`,
        html: deliveryFinalAlertEmail({
          party: 'receiver',
          offerName,
          reference: pr.reference,
          deadlineAt: pr.delivery_deadline_at,
          transactionUrl: `${APP_URL}/t/${pr.reference}`,
        }),
      });
      results.push({ to: 'receiver', sent: true });
    } catch (err: any) {
      results.push({ to: 'receiver', sent: false, error: err.message });
    }
  }

  // Email au client
  if (clientEmail) {
    try {
      await sendEmail({
        to: clientEmail,
        subject: `⏰ URGENT — Confirmez la réception (${pr.reference})`,
        html: deliveryFinalAlertEmail({
          party: 'client',
          offerName,
          reference: pr.reference,
          deadlineAt: pr.delivery_deadline_at,
          transactionUrl: `${APP_URL}/t/${pr.reference}`,
        }),
      });
      results.push({ to: 'client', sent: true });
    } catch (err: any) {
      results.push({ to: 'client', sent: false, error: err.message });
    }
  }

  return { sent: results.some((r) => r.sent), results };
}

// =====================================================================
// Notification de transaction conclue (aux 2 parties)
// =====================================================================
export async function notifyDeliveryConcluded(
  paymentRequestId: string,
  conclusionType: 'both_confirmed' | 'auto_closed'
) {
  const supabase = createAdminClient() as any;

  const { data: pr } = await supabase
    .from('payment_requests')
    .select(
      `id, reference, client_email, delivery_concluded_at,
       offers(name),
       fund_receivers(display_name, accounts(email))`
    )
    .eq('id', paymentRequestId)
    .single();

  if (!pr) return { sent: false, reason: 'not_found' };

  const offerName = pr.offers?.name || 'Offre';
  const receiverEmail = (pr as any).fund_receivers?.accounts?.email;
  const clientEmail = pr.client_email;

  const results: any[] = [];

  if (receiverEmail) {
    try {
      await sendEmail({
        to: receiverEmail,
        subject: `✅ Transaction conclue — ${pr.reference}`,
        html: deliveryConcludedEmail({
          party: 'receiver',
          offerName,
          reference: pr.reference,
          conclusionType,
          concludedAt: pr.delivery_concluded_at,
          transactionUrl: `${APP_URL}/t/${pr.reference}`,
        }),
      });
      results.push({ to: 'receiver', sent: true });
    } catch (err: any) {
      results.push({ to: 'receiver', sent: false, error: err.message });
    }
  }

  if (clientEmail) {
    try {
      await sendEmail({
        to: clientEmail,
        subject: `✅ Transaction conclue — ${pr.reference}`,
        html: deliveryConcludedEmail({
          party: 'client',
          offerName,
          reference: pr.reference,
          conclusionType,
          concludedAt: pr.delivery_concluded_at,
          transactionUrl: `${APP_URL}/t/${pr.reference}`,
        }),
      });
      results.push({ to: 'client', sent: true });
    } catch (err: any) {
      results.push({ to: 'client', sent: false, error: err.message });
    }
  }

  return { sent: results.some((r) => r.sent), results };
}

// =====================================================================
// Email de rappel de licence
// =====================================================================
export async function notifyLicenseReminder(
  receiverId: string,
  kind: 'reminder_15d' | 'cutoff_notice' | 'grace_alert' | 'service_cut'
) {
  const supabase = createAdminClient() as any;

  const { data: receiver } = await supabase
    .from('fund_receivers')
    .select(
      `id, display_name, license_paid_until, accounts(email, full_name)`
    )
    .eq('id', receiverId)
    .single();

  if (!receiver) return { sent: false, reason: 'not_found' };

  const email = (receiver as any).accounts?.email;
  if (!email) return { sent: false, reason: 'no_email' };

  const subjects: Record<string, string> = {
    reminder_15d: '⏰ Votre licence ETORF expire dans 15 jours',
    cutoff_notice: '🚨 Votre licence ETORF a expiré',
    grace_alert: '⚠️ Dernier rappel : grâce de 3 jours',
    service_cut: '⛔ Service ETORF suspendu',
  };

  const messages: Record<string, string> = {
    reminder_15d: 'Pensez à renouveler votre licence pour éviter toute interruption.',
    cutoff_notice: 'Votre licence est arrivée à échéance. Vous avez 3 jours de grâce.',
    grace_alert: 'La période de grâce se termine bientôt. Renouvelez pour éviter la coupure.',
    service_cut: 'Votre service est suspendu suite à l\'expiration de votre licence.',
  };

  try {
    await sendEmail({
      to: email,
      subject: subjects[kind],
      html: `
        <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
          <h1 style="color:#0E7C66;">${subjects[kind]}</h1>
          <p>Bonjour,</p>
          <p>${messages[kind]}</p>
          <p><strong>Projet :</strong> ${receiver.display_name}</p>
          <p><strong>Date d'échéance :</strong> ${receiver.license_paid_until ? new Date(receiver.license_paid_until).toLocaleDateString('fr-FR') : 'N/A'}</p>
          <a href="${APP_URL}/dashboard" style="display:inline-block;background:#0E7C66;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;margin-top:20px;">
            Gérer ma licence
          </a>
          <p style="color:#9CA3AF;font-size:12px;margin-top:30px;">
            © 2026 ETORF, filiale de Nour Enterprises BJ
          </p>
        </div>
      `,
    });
    return { sent: true };
  } catch (err: any) {
    console.error('Erreur email notifyLicenseReminder:', err);
    return { sent: false, reason: err.message };
  }
  }
