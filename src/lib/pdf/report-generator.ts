import 'server-only';
import PDFDocument from 'pdfkit';
import { createAdminClient } from '@/lib/supabase/admin';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://etorf.vercel.app';

// =====================================================================
// Types
// =====================================================================

export type ReportFrequency = 'daily' | 'weekly' | 'monthly' | 'on_demand';

export interface ReportOptions {
  receiverId: string;
  startDate: string; // ISO
  endDate: string;   // ISO
  frequency: ReportFrequency;
  includeDetails?: boolean; // inclure le tableau détaillé
}

interface ReportData {
  receiver: {
    display_name: string;
    kind: string;
  };
  period: {
    start: string;
    end: string;
    frequency: string;
  };
  summary: {
    total_validated: number;
    total_pending: number;
    total_rejected: number;
    count_validated: number;
    count_pending: number;
    count_rejected: number;
    average_amount: number;
    currency: string;
  };
  top_offers: Array<{
    offer_name: string;
    count: number;
    total: number;
  }>;
  transactions: Array<{
    reference: string;
    created_at: string;
    validated_at: string | null;
    amount: number;
    currency: string;
    status: string;
    offer_name: string;
    client_operator: string | null;
  }>;
}

// =====================================================================
// Fonction utilitaire — récupération des données
// =====================================================================

async function fetchReportData(options: ReportOptions): Promise<ReportData> {
  const supabase = createAdminClient() as any;

  // 1. Infos du receiver
  const { data: receiver, error: recErr } = await supabase
    .from('fund_receivers')
    .select('display_name, kind')
    .eq('id', options.receiverId)
    .single();

  if (recErr || !receiver) {
    throw new Error('Receveur introuvable');
  }

  // 2. Transactions sur la période
  const { data: transactions, error: txErr } = await supabase
    .from('payment_requests')
    .select(
      `reference, created_at, validated_at, amount_expected, currency,
       status, client_operator,
       offers(name)`
    )
    .eq('receiver_id', options.receiverId)
    .gte('created_at', options.startDate)
    .lte('created_at', options.endDate)
    .order('created_at', { ascending: false })
    .limit(500);

  if (txErr) {
    throw new Error(`Erreur récupération transactions : ${txErr.message}`);
  }

  const allTx = transactions || [];

  // 3. Calcul des stats
  const validated = allTx.filter((t: any) => t.status === 'validated');
  const pending = allTx.filter((t: any) =>
    ['paid_pending_verif', 'verifying', 'pending_manual', 'awaiting_payment'].includes(t.status)
  );
  const rejected = allTx.filter((t: any) => t.status === 'rejected');

  const totalValidated = validated.reduce(
    (sum: number, t: any) => sum + Number(t.amount_expected || 0),
    0
  );

  const countValidated = validated.length;

  // 4. Top offres (agrégat)
  const offersMap = new Map<string, { count: number; total: number }>();
  for (const t of validated) {
    const name = (t as any).offers?.name || 'Offre';
    const existing = offersMap.get(name) || { count: 0, total: 0 };
    existing.count += 1;
    existing.total += Number(t.amount_expected || 0);
    offersMap.set(name, existing);
  }

  const topOffers = Array.from(offersMap.entries())
    .map(([offer_name, data]) => ({ offer_name, ...data }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  // 5. Normaliser les transactions
  const normalizedTx = allTx.map((t: any) => ({
    reference: t.reference,
    created_at: t.created_at,
    validated_at: t.validated_at,
    amount: Number(t.amount_expected || 0),
    currency: t.currency || 'FCFA',
    status: t.status,
    offer_name: (t as any).offers?.name || 'Offre',
    client_operator: t.client_operator,
  }));

  return {
    receiver: {
      display_name: receiver.display_name,
      kind: receiver.kind,
    },
    period: {
      start: options.startDate,
      end: options.endDate,
      frequency: options.frequency,
    },
    summary: {
      total_validated: totalValidated,
      total_pending: pending.reduce(
        (sum: number, t: any) => sum + Number(t.amount_expected || 0),
        0
      ),
      total_rejected: rejected.reduce(
        (sum: number, t: any) => sum + Number(t.amount_expected || 0),
        0
      ),
      count_validated: countValidated,
      count_pending: pending.length,
      count_rejected: rejected.length,
      average_amount: countValidated > 0 ? totalValidated / countValidated : 0,
      currency: 'FCFA',
    },
    top_offers: topOffers,
    transactions: normalizedTx,
  };
}

// =====================================================================
// Génération du rapport PDF
// =====================================================================

export async function generateReportPdf(options: ReportOptions): Promise<Buffer> {
  const data = await fetchReportData(options);

  const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 50, right: 50 },
      bufferPages: true, // pour gérer la pagination
      info: {
        Title: `Rapport ETORF — ${data.receiver.display_name}`,
        Author: 'ETORF',
        Subject: `Rapport ${data.period.frequency}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const labelX = doc.page.margins.left;
    const valueX = doc.page.margins.left + pageWidth * 0.45;

    // ================================================================
    // EN-TÊTE
    // ================================================================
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

    doc.moveDown(1);

    doc
      .fontSize(18)
      .fillColor('#111827')
      .font('Helvetica-Bold')
      .text(`Rapport ${frequencyLabel(data.period.frequency)}`, { align: 'center' });

    doc
      .fontSize(10)
      .fillColor('#6B7280')
      .font('Helvetica')
      .text(
        `${new Date(data.period.start).toLocaleDateString('fr-FR')} — ${new Date(data.period.end).toLocaleDateString('fr-FR')}`,
        { align: 'center' }
      );

    doc.moveDown(1.5);

    // ================================================================
    // INFOS RECEVEUR
    // ================================================================
    doc
      .fontSize(11)
      .fillColor('#111827')
      .font('Helvetica-Bold')
      .text('Receveur');

    doc
      .fontSize(10)
      .fillColor('#374151')
      .font('Helvetica')
      .text(data.receiver.display_name)
      .text(`Type : ${data.receiver.kind}`);

    doc.moveDown(1);

    // ================================================================
    // RÉSUMÉ
    // ================================================================
    doc
      .fontSize(13)
      .fillColor('#111827')
      .font('Helvetica-Bold')
      .text('Résumé de la période');

    doc.moveDown(0.5);

    const summaryRows: [string, string][] = [
      [
        'Total validé',
        `${data.summary.total_validated.toLocaleString()} ${data.summary.currency}`,
      ],
      ['Nombre de paiements validés', data.summary.count_validated.toString()],
      [
        'Panier moyen',
        `${Math.round(data.summary.average_amount).toLocaleString()} ${data.summary.currency}`,
      ],
      ['En attente', `${data.summary.count_pending} (${data.summary.total_pending.toLocaleString()} ${data.summary.currency})`],
      ['Rejetés', `${data.summary.count_rejected} (${data.summary.total_rejected.toLocaleString()} ${data.summary.currency})`],
    ];

    doc.fontSize(10);
    let y = doc.y;
    for (const [label, value] of summaryRows) {
      doc
        .font('Helvetica')
        .fillColor('#6B7280')
        .text(label, labelX, y);
      doc
        .font('Helvetica-Bold')
        .fillColor('#111827')
        .text(value, valueX, y, { width: pageWidth * 0.55, align: 'right' });
      y += 18;
    }
    doc.y = y + 10;

    // ================================================================
    // TOP OFFRES
    // ================================================================
    if (data.top_offers.length > 0) {
      doc
        .fontSize(13)
        .fillColor('#111827')
        .font('Helvetica-Bold')
        .text('Top 5 des offres');
      doc.moveDown(0.5);

      for (const offer of data.top_offers) {
        doc
          .fontSize(10)
          .fillColor('#374151')
          .font('Helvetica')
          .text(`• ${offer.offer_name}`, labelX, doc.y);
        doc
          .fillColor('#6B7280')
          .text(
            `  ${offer.count} vente${offer.count > 1 ? 's' : ''} — ${offer.total.toLocaleString()} ${data.summary.currency}`,
            labelX,
            doc.y
          );
        doc.moveDown(0.3);
      }

      doc.moveDown(0.5);
           }

                                                  // ================================================================
    // TABLEAU DÉTAILLÉ DES TRANSACTIONS
    // ================================================================
    if (options.includeDetails !== false && data.transactions.length > 0) {
      // Ajouter une nouvelle page pour le tableau
      doc.addPage();

      doc
        .fontSize(13)
        .fillColor('#111827')
        .font('Helvetica-Bold')
        .text('Détail des transactions');

      doc.moveDown(0.8);

      // En-têtes du tableau
      const colWidths = {
        reference: pageWidth * 0.18,
        date: pageWidth * 0.16,
        offer: pageWidth * 0.24,
        amount: pageWidth * 0.16,
        status: pageWidth * 0.14,
        operator: pageWidth * 0.12,
      };
      const colPositions = {
        reference: labelX,
        date: labelX + colWidths.reference,
        offer: labelX + colWidths.reference + colWidths.date,
        amount: labelX + colWidths.reference + colWidths.date + colWidths.offer,
        status:
          labelX +
          colWidths.reference +
          colWidths.date +
          colWidths.offer +
          colWidths.amount,
        operator:
          labelX +
          colWidths.reference +
          colWidths.date +
          colWidths.offer +
          colWidths.amount +
          colWidths.status,
      };

      const drawHeader = () => {
        const headerY = doc.y;
        doc.fontSize(8).fillColor('#374151').font('Helvetica-Bold');
        doc.text('Référence', colPositions.reference, headerY, {
          width: colWidths.reference,
        });
        doc.text('Date', colPositions.date, headerY, { width: colWidths.date });
        doc.text('Offre', colPositions.offer, headerY, {
          width: colWidths.offer,
        });
        doc.text('Montant', colPositions.amount, headerY, {
          width: colWidths.amount,
          align: 'right',
        });
        doc.text('Statut', colPositions.status, headerY, {
          width: colWidths.status,
        });
        doc.text('Op.', colPositions.operator, headerY, {
          width: colWidths.operator,
        });

        doc
          .strokeColor('#D1D5DB')
          .lineWidth(0.5)
          .moveTo(labelX, headerY + 12)
          .lineTo(labelX + pageWidth, headerY + 12)
          .stroke();

        doc.y = headerY + 16;
      };

      drawHeader();

      // Limiter à 100 transactions pour ne pas exploser le PDF
      const txToShow = data.transactions.slice(0, 100);

      for (const tx of txToShow) {
        // Vérifier s'il reste de la place sur la page
        if (doc.y > doc.page.height - doc.page.margins.bottom - 40) {
          doc.addPage();
          drawHeader();
        }

        const rowY = doc.y;
        doc.fontSize(7.5).fillColor('#111827').font('Helvetica');

        const shortRef =
          tx.reference.length > 12
            ? tx.reference.slice(0, 12) + '…'
            : tx.reference;

        doc.text(shortRef, colPositions.reference, rowY, {
          width: colWidths.reference,
        });
        doc.text(
          new Date(tx.created_at).toLocaleDateString('fr-FR'),
          colPositions.date,
          rowY,
          { width: colWidths.date }
        );
        doc.text(
          tx.offer_name.length > 22
            ? tx.offer_name.slice(0, 22) + '…'
            : tx.offer_name,
          colPositions.offer,
          rowY,
          { width: colWidths.offer }
        );
        doc.text(tx.amount.toLocaleString(), colPositions.amount, rowY, {
          width: colWidths.amount,
          align: 'right',
        });
        doc.text(
          statusShortLabel(tx.status),
          colPositions.status,
          rowY,
          { width: colWidths.status }
        );
        doc.text(
          tx.client_operator || '—',
          colPositions.operator,
          rowY,
          { width: colWidths.operator }
        );

        doc.y = rowY + 11;
      }

      if (data.transactions.length > txToShow.length) {
        doc.moveDown(0.5);
        doc
          .fontSize(7)
          .fillColor('#6B7280')
          .font('Helvetica')
          .text(
            `… et ${data.transactions.length - txToShow.length} autres transactions non affichées`
          );
      }
    }

    // ================================================================
    // FOOTER — sur toutes les pages
    // ================================================================
    const pageRange = doc.bufferedPageRange();
    for (let i = 0; i < pageRange.count; i++) {
      doc.switchToPage(i);

      const footerY = doc.page.height - doc.page.margins.bottom + 10;

      // Ligne de séparation
      doc
        .strokeColor('#E5E7EB')
        .lineWidth(0.5)
        .moveTo(labelX, footerY - 8)
        .lineTo(labelX + pageWidth, footerY - 8)
        .stroke();

      // Texte du footer
      doc
        .fontSize(7)
        .fillColor('#9CA3AF')
        .font('Helvetica')
        .text(
          `© 2026 ETORF, filiale de Nour Enterprises BJ — Rapport généré le ${new Date().toLocaleString('fr-FR')}`,
          labelX,
          footerY,
          { width: pageWidth * 0.75 }
        );

      // Numéro de page
      doc.text(
        `${i + 1} / ${pageRange.count}`,
        labelX + pageWidth * 0.75,
        footerY,
        { width: pageWidth * 0.25, align: 'right' }
      );
    }

    doc.end();
  });

  return pdfBuffer;
}

// =====================================================================
// Helpers
// =====================================================================

function frequencyLabel(freq: string): string {
  switch (freq) {
    case 'daily':
      return 'journalier';
    case 'weekly':
      return 'hebdomadaire';
    case 'monthly':
      return 'mensuel';
    case 'on_demand':
      return 'à la demande';
    default:
      return freq;
  }
}

function statusShortLabel(status: string): string {
  switch (status) {
    case 'validated':
      return '✅ Validé';
    case 'pending_manual':
      return '👆 Manuel';
    case 'paid_pending_verif':
      return '🔍 Vérif.';
    case 'verifying':
      return '🔍 Vérif.';
    case 'awaiting_payment':
      return '⏳ Attente';
    case 'rejected':
      return '❌ Rejeté';
    case 'expired':
      return '⌛ Expiré';
    case 'disputed':
      return '⚖️ Litige';
    case 'closed':
      return '📁 Clos';
    default:
      return status;
  }
}
