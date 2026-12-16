// =====================================================================
// ETORF — Envoi d'emails via Gmail SMTP
// =====================================================================

import 'server-only';
import nodemailer from 'nodemailer';

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (transporter) return transporter;

  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    throw new Error(
      'GMAIL_USER et GMAIL_APP_PASSWORD doivent être définis dans les variables d\'environnement'
    );
  }

  transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: { user, pass },
  });

  return transporter;
}

export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
};

export async function sendEmail(input: SendEmailInput) {
  const transporter = getTransporter();
  const from = process.env.RESEND_FROM_EMAIL || process.env.GMAIL_USER!;

  const info = await transporter.sendMail({
    from: `"ETORF" <${from}>`,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text || stripHtml(input.html),
    replyTo: input.replyTo,
  });

  return info;
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://etorf.vercel.app';

// =====================================================================
// Templates existants
// =====================================================================

export function paymentConfirmedEmail(data: {
  clientName?: string;
  offerName: string;
  amount: number;
  currency: string;
  reference: string;
  receiptNumber: string;
  receiptUrl: string;
  requiresDeliveryConfirmation?: boolean;
  deliveryDeadlineAt?: string | null;
}) {
  const deliveryBlock =
    data.requiresDeliveryConfirmation && data.deliveryDeadlineAt
      ? `
        <div style="background:#FEF3C7;border:1px solid #FCD34D;border-radius:8px;padding:12px;margin:16px 0;">
          <p style="margin:0;color:#78350F;font-size:14px;">
            <strong>📦 Livraison en cours</strong><br/>
            Le receveur s'engage à vous livrer sous <strong>${new Date(data.deliveryDeadlineAt).toLocaleString('fr-FR')}</strong>.<br/>
            Confirmez la réception dès que vous êtes livré(e) sur
            <a href="${APP_URL}/t/${data.reference}" style="color:#0E7C66;font-weight:600;">votre page de transaction</a>.
          </p>
        </div>
      `
      : '';

  return `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
      <h1 style="color:#0E7C66;">✅ Paiement confirmé</h1>
      <p>Bonjour${data.clientName ? ' ' + data.clientName : ''},</p>
      <p>Votre paiement a été <strong>validé</strong> par le receveur.</p>
      <table style="width:100%;border-collapse:collapse;margin:20px 0;">
        <tr><td style="padding:8px 0;color:#6B7280;">Offre</td><td style="text-align:right;font-weight:600;">${data.offerName}</td></tr>
        <tr><td style="padding:8px 0;color:#6B7280;">Montant</td><td style="text-align:right;font-weight:600;">${data.amount.toLocaleString()} ${data.currency}</td></tr>
        <tr><td style="padding:8px 0;color:#6B7280;">Référence</td><td style="text-align:right;font-family:monospace;">${data.reference}</td></tr>
        <tr><td style="padding:8px 0;color:#6B7280;">Reçu</td><td style="text-align:right;font-family:monospace;">${data.receiptNumber}</td></tr>
      </table>
      ${deliveryBlock}
      <a href="${data.receiptUrl}" style="display:inline-block;background:#0E7C66;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">
        Voir mon reçu
      </a>
      <p style="color:#9CA3AF;font-size:12px;margin-top:30px;">
        © 2026 ETORF, filiale de Nour Enterprises BJ
      </p>
    </div>
  `;
}

export function paymentPendingEmail(data: {
  offerName: string;
  amount: number;
  currency: string;
  reference: string;
  paymentUrl: string;
}) {
  return `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
      <h1 style="color:#0E7C66;">⏳ Paiement à confirmer</h1>
      <p>Une demande de paiement est en attente de votre confirmation.</p>
      <table style="width:100%;border-collapse:collapse;margin:20px 0;">
        <tr><td style="padding:8px 0;color:#6B7280;">Offre</td><td style="text-align:right;font-weight:600;">${data.offerName}</td></tr>
        <tr><td style="padding:8px 0;color:#6B7280;">Montant</td><td style="text-align:right;font-weight:600;">${data.amount.toLocaleString()} ${data.currency}</td></tr>
        <tr><td style="padding:8px 0;color:#6B7280;">Référence</td><td style="text-align:right;font-family:monospace;">${data.reference}</td></tr>
      </table>
      <a href="${data.paymentUrl}" style="display:inline-block;background:#0E7C66;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">
        Confirmer le paiement
      </a>
      <p style="color:#9CA3AF;font-size:12px;margin-top:30px;">
        © 2026 ETORF, filiale de Nour Enterprises BJ
      </p>
    </div>
  `;
}

export function disputeOpenedEmail(data: {
  caseType: string;
  reference: string;
  receiverName: string;
  reason: string;
}) {
  return `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
      <h1 style="color:#DC2626;">⚖️ Litige ouvert</h1>
      <p>Un litige a été ouvert sur une de vos transactions.</p>
      <table style="width:100%;border-collapse:collapse;margin:20px 0;">
        <tr><td style="padding:8px 0;color:#6B7280;">Type</td><td style="text-align:right;font-weight:600;">${data.caseType}</td></tr>
        <tr><td style="padding:8px 0;color:#6B7280;">Référence</td><td style="text-align:right;font-family:monospace;">${data.reference}</td></tr>
        <tr><td style="padding:8px 0;color:#6B7280;">Receveur</td><td style="text-align:right;font-weight:600;">${data.receiverName}</td></tr>
        <tr><td style="padding:8px 0;color:#6B7280;">Motif</td><td style="text-align:right;">${data.reason}</td></tr>
      </table>
      <p>Un agent IA va analyser la situation et vous contactera prochainement.</p>
      <p style="color:#9CA3AF;font-size:12px;margin-top:30px;">
        © 2026 ETORF, filiale de Nour Enterprises BJ
      </p>
    </div>
  `;
}

// =====================================================================
// NOUVEAUX templates : livraison
// =====================================================================

export function validationRequiredAlarmEmail(data: {
  offerName: string;
  amount: number;
  currency: string;
  reference: string;
  paymentUrl: string;
  requiresDeliveryConfirmation: boolean;
}) {
  return `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;padding:20px;border:3px solid #DC2626;border-radius:12px;">
      <div style="text-align:center;margin-bottom:16px;">
        <span style="font-size:48px;">🚨</span>
      </div>
      <h1 style="color:#DC2626;text-align:center;">ACTION REQUISE</h1>
      <p style="font-size:16px;text-align:center;font-weight:600;">
        Un client vient de soumettre un paiement. Vous devez le valider.
      </p>
      <table style="width:100%;border-collapse:collapse;margin:20px 0;">
        <tr><td style="padding:8px 0;color:#6B7280;">Offre</td><td style="text-align:right;font-weight:600;">${data.offerName}</td></tr>
        <tr><td style="padding:8px 0;color:#6B7280;">Montant</td><td style="text-align:right;font-weight:600;font-size:18px;">${data.amount.toLocaleString()} ${data.currency}</td></tr>
        <tr><td style="padding:8px 0;color:#6B7280;">Référence</td><td style="text-align:right;font-family:monospace;">${data.reference}</td></tr>
      </table>
      ${
        data.requiresDeliveryConfirmation
          ? `
        <div style="background:#FEE2E2;border:1px solid #FCA5A5;border-radius:8px;padding:12px;margin:16px 0;">
          <p style="margin:0;color:#991B1B;font-size:14px;">
            <strong>⚠️ Cette offre nécessite une livraison manuelle.</strong><br/>
            Après validation, vous devrez préciser le temps max pour satisfaire le client.
          </p>
        </div>
      `
          : ''
      }
      <div style="text-align:center;margin-top:24px;">
        <a href="${data.paymentUrl}" style="display:inline-block;background:#DC2626;color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:700;font-size:16px;">
          Valider le paiement maintenant
        </a>
      </div>
      <p style="color:#9CA3AF;font-size:12px;margin-top:30px;text-align:center;">
        © 2026 ETORF, filiale de Nour Enterprises BJ
      </p>
    </div>
  `;
}

export function deliveryFinalAlertEmail(data: {
  party: 'client' | 'receiver';
  offerName: string;
  reference: string;
  deadlineAt: string | null;
  transactionUrl: string;
}) {
  const partyTitle =
    data.party === 'client'
      ? 'Confirmez la réception de votre commande'
      : 'Confirmez la livraison au client';

  const partyMessage =
    data.party === 'client'
      ? 'Vous devez confirmer que vous avez bien reçu votre commande. Sans confirmation de votre part (ou du receveur) dans les 12 heures, la transaction sera automatiquement clôturée.'
      : 'Vous devez confirmer que vous avez bien livré le client. Sans confirmation de votre part (ou du client) dans les 12 heures, la transaction sera automatiquement clôturée.';

  return `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;padding:20px;border:2px solid #F59E0B;border-radius:12px;">
      <div style="text-align:center;margin-bottom:16px;">
        <span style="font-size:48px;">⏰</span>
      </div>
      <h1 style="color:#F59E0B;text-align:center;">Dernier rappel</h1>
      <p style="font-size:16px;text-align:center;font-weight:600;">
        ${partyTitle}
      </p>
      <p>${partyMessage}</p>
      <table style="width:100%;border-collapse:collapse;margin:20px 0;">
        <tr><td style="padding:8px 0;color:#6B7280;">Offre</td><td style="text-align:right;font-weight:600;">${data.offerName}</td></tr>
        <tr><td style="padding:8px 0;color:#6B7280;">Référence</td><td style="text-align:right;font-family:monospace;">${data.reference}</td></tr>
        ${
          data.deadlineAt
            ? `<tr><td style="padding:8px 0;color:#6B7280;">Échéance</td><td style="text-align:right;font-weight:600;">${new Date(data.deadlineAt).toLocaleString('fr-FR')}</td></tr>`
            : ''
        }
      </table>
      <div style="text-align:center;margin-top:24px;">
        <a href="${data.transactionUrl}" style="display:inline-block;background:#F59E0B;color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:700;font-size:16px;">
          Confirmer maintenant
        </a>
      </div>
      <p style="color:#9CA3AF;font-size:12px;margin-top:30px;text-align:center;">
        © 2026 ETORF, filiale de Nour Enterprises BJ
      </p>
    </div>
  `;
}

export function deliveryConcludedEmail(data: {
  party: 'client' | 'receiver';
  offerName: string;
  reference: string;
  conclusionType: 'both_confirmed' | 'auto_closed';
  concludedAt: string | null;
  transactionUrl: string;
}) {
  const typeLabel =
    data.conclusionType === 'both_confirmed'
      ? '✅ Confirmée par les deux parties'
      : '🔄 Clôturée automatiquement (délai dépassé)';

  return `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
      <div style="text-align:center;margin-bottom:16px;">
        <span style="font-size:48px;">✅</span>
      </div>
      <h1 style="color:#16A34A;text-align:center;">Transaction conclue</h1>
      <p style="font-size:16px;text-align:center;">
        La transaction <strong>${data.reference}</strong> est maintenant conclue.
      </p>
      <table style="width:100%;border-collapse:collapse;margin:20px 0;">
        <tr><td style="padding:8px 0;color:#6B7280;">Offre</td><td style="text-align:right;font-weight:600;">${data.offerName}</td></tr>
        <tr><td style="padding:8px 0;color:#6B7280;">Type de conclusion</td><td style="text-align:right;font-weight:600;">${typeLabel}</td></tr>
        ${
          data.concludedAt
            ? `<tr><td style="padding:8px 0;color:#6B7280;">Date</td><td style="text-align:right;">${new Date(data.concludedAt).toLocaleString('fr-FR')}</td></tr>`
            : ''
        }
      </table>
      <div style="text-align:center;margin-top:24px;">
        <a href="${data.transactionUrl}" style="display:inline-block;background:#16A34A;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
          Voir la transaction
        </a>
      </div>
      <p style="color:#9CA3AF;font-size:12px;margin-top:30px;text-align:center;">
        © 2026 ETORF, filiale de Nour Enterprises BJ
      </p>
    </div>
  `;
}
