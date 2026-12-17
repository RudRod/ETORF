import 'server-only';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { createAdminClient } from '@/lib/supabase/admin';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://etorf.vercel.app';

// =====================================================================
// Génération du reçu PDF
// =====================================================================

export async function generateReceiptPdf(receiptId: string): Promise<Buffer> {
  const supabase = createAdminClient() as any;

  // 1. Récupérer le reçu + infos liées
  const { data: receipt, error } = await supabase
    .from('receipts')
    .select(
      `id, receipt_number, amount, currency, offer_name, receiver_name,
       qr_payload, qr_signature, issued_at, client_email, client_phone,
       payment_request_id,
       payment_requests(reference, created_at, validated_at, client_operator)`
    )
    .eq('id', receiptId)
    .single();

  if (error || !receipt) {
    throw new Error('Reçu introuvable');
  }

  // 2. Générer le QR code (data URL PNG)
  const qrDataUrl = await QRCode.toDataURL(receipt.qr_payload || `${APP_URL}/r/${receipt.receipt_number}`, {
    width: 200,
    margin: 1,
    color: {
      dark: '#0E7C66',
      light: '#FFFFFF',
    },
  });

  // 3. Créer le PDF
  const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A5',
      margins: { top: 40, bottom: 40, left: 40, right: 40 },
      info: {
        Title: `Reçu ETORF ${receipt.receipt_number}`,
        Author: 'ETORF',
        Subject: 'Reçu certifié',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // === EN-TÊTE ===
    doc
      .fontSize(24)
      .fillColor('#0E7C66')
      .font('Helvetica-Bold')
      .text('ETORF', { align: 'center' });

    doc
      .fontSize(9)
      .fillColor('#6B7280')
      .font('Helvetica')
      .text('Easy Traceability of Online Received Funds', { align: 'center' });

    doc.moveDown(0.5);
    doc
      .fontSize(10)
      .fillColor('#0E7C66')
      .font('Helvetica-Bold')
      .text('REÇU CERTIFIÉ', { align: 'center' });

    doc.moveDown(1);

    // === NUMÉRO DE REÇU ===
    doc
      .fontSize(14)
      .fillColor('#111827')
      .font('Helvetica-Bold')
      .text(receipt.receipt_number, { align: 'center' });

    doc
      .fontSize(8)
      .fillColor('#6B7280')
      .font('Helvetica')
      .text('Numéro de reçu', { align: 'center' });

    doc.moveDown(1.5);

    // === QR CODE (centré) ===
    const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const qrSize = 150;
    const qrX = doc.page.margins.left + (pageWidth - qrSize) / 2;

    doc.image(qrBuffer, qrX, doc.y, { width: qrSize, height: qrSize });
    doc.y += qrSize + 10;

    doc
      .fontSize(8)
      .fillColor('#6B7280')
      .font('Helvetica')
      .text('Scannez pour vérifier', { align: 'center' });

    doc.moveDown(1.5);

    // === DÉTAILS (tableau simple) ===
    const startY = doc.y;
    const labelX = doc.page.margins.left;
    const valueX = doc.page.margins.left + pageWidth * 0.45;

    doc.fontSize(10).fillColor('#111827');

    const rows: [string, string][] = [
      ['Montant', `${Number(receipt.amount).toLocaleString()} ${receipt.currency}`],
      ['Offre', receipt.offer_name || '—'],
      ['Receveur', receipt.receiver_name || '—'],
      ['Date', new Date(receipt.issued_at).toLocaleString('fr-FR')],
    ];

    if (receipt.payment_requests?.reference) {
      rows.push(['Référence', receipt.payment_requests.reference]);
    }

    if (receipt.payment_requests?.client_operator) {
      rows.push(['Opérateur', receipt.payment_requests.client_operator]);
    }

    let currentY = startY;
    for (const [label, value] of rows) {
      doc
        .font('Helvetica')
        .fillColor('#6B7280')
        .text(label, labelX, currentY, { width: pageWidth * 0.4 });

      doc
        .font('Helvetica-Bold')
        .fillColor('#111827')
        .text(value, valueX, currentY, { width: pageWidth * 0.55, align: 'right' });

      currentY += 18;

      // Ligne pointillée
      doc
        .strokeColor('#E5E7EB')
        .lineWidth(0.5)
        .dash(2, { space: 2 })
        .moveTo(labelX, currentY - 5)
        .lineTo(labelX + pageWidth, currentY - 5)
        .stroke()
        .undash();
    }

    doc.y = currentY + 10;

    // === SIGNATURE ===
    if (receipt.qr_signature) {
      doc
        .fontSize(7)
        .fillColor('#9CA3AF')
        .font('Courier')
        .text(
          `Signature: ${receipt.qr_signature.slice(0, 32)}...`,
          { align: 'center' }
        );
    }

    doc.moveDown(1);

    // === MENTIONS LÉGALES ===
    doc
      .fontSize(7)
      .fillColor('#9CA3AF')
      .font('Helvetica')
      .text(
        'Ce reçu certifie la validation d\'un paiement Mobile Money tracé par ETORF. ' +
        'ETORF n\'encaisse aucun fonds. Vérifiable en ligne à l\'adresse ' +
        `${APP_URL}/r/${receipt.receipt_number}`,
        { align: 'center', width: pageWidth }
      );

    doc.moveDown(0.5);
    doc
      .fontSize(7)
      .fillColor('#9CA3AF')
      .text(
        '© 2026 ETORF, filiale de Nour Enterprises BJ',
        { align: 'center' }
      );

    doc.end();
  });

  return pdfBuffer;
        }
