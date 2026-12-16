// =====================================================================
// ETORF — Envoi d'emails via Gmail SMTP
// Utilise Nodemailer + mot de passe d'application Gmail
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
    secure: false, // 587 = STARTTLS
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

// =====================================================================
// Templates
// =====================================================================

export function paymentConfirmedEmail(data: {
  clientName?: string;
  offerName: string;
  amount: number;
  currency: string;
  reference: string;
  receiptNumber: string;
  receiptUrl: string;
}) {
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
