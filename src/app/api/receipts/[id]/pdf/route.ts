import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateReceiptPdf } from '@/lib/pdf/receipt-generator';
import { apiError } from '@/lib/api/response';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createAdminClient() as any;

    // Vérifier que le reçu existe (par ID ou par numéro de reçu)
    const { data: receipt } = await supabase
      .from('receipts')
      .select('id, receipt_number, revoked')
      .or(`id.eq.${params.id},receipt_number.eq.${params.id}`)
      .single();

    if (!receipt) {
      return apiError('Reçu introuvable', 404);
    }

    if (receipt.revoked) {
      return apiError('Ce reçu a été révoqué', 410);
    }

    // Générer le PDF
    const pdfBuffer = await generateReceiptPdf(receipt.id);

    // Retourner le PDF
    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="recu-etorf-${receipt.receipt_number}.pdf"`,
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (error: any) {
    console.error('Erreur API Receipt PDF:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
      }
