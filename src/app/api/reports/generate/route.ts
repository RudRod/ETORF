import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateReportPdf } from '@/lib/pdf/report-generator';
import { apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

const generateSchema = z.object({
  frequency: z.enum(['daily', 'weekly', 'monthly', 'on_demand']),
  start_date: z.string().datetime().optional(),
  end_date: z.string().datetime().optional(),
  receiver_id: z.string().uuid().optional(),
  include_details: z.boolean().optional().default(true),
});

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = generateSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;

    // 1. Déterminer le receiver
    let receiverId = result.data.receiver_id;

    if (!receiverId) {
      // Prendre le premier receiver du user
      const { data: receiver } = await supabase
        .from('fund_receivers')
        .select('id')
        .eq('account_id', user.account_id)
        .limit(1)
        .single();

      if (!receiver) {
        return apiError('Aucun receiver associé à ce compte', 404);
      }
      receiverId = receiver.id;
    } else {
      // Vérifier la propriété
      const { data: receiver } = await supabase
        .from('fund_receivers')
        .select('account_id')
        .eq('id', receiverId)
        .single();

      if (!receiver || receiver.account_id !== user.account_id) {
        return apiError('Receiver introuvable ou non autorisé', 403);
      }
    }

    // 2. Calculer les dates selon la fréquence si non fournies
    let startDate = result.data.start_date;
    let endDate = result.data.end_date;

    if (!startDate || !endDate) {
      const now = new Date();
      endDate = endDate || now.toISOString();

      const start = new Date(now);
      switch (result.data.frequency) {
        case 'daily':
          start.setHours(0, 0, 0, 0);
          break;
        case 'weekly':
          start.setDate(start.getDate() - 7);
          break;
        case 'monthly':
          start.setMonth(start.getMonth() - 1);
          break;
        case 'on_demand':
          start.setDate(start.getDate() - 30); // défaut 30 jours
          break;
      }
      startDate = startDate || start.toISOString();
    }

    // 3. Générer le PDF
    const pdfBuffer = await generateReportPdf({
      receiverId: receiverId!,
      startDate,
      endDate,
      frequency: result.data.frequency,
      includeDetails: result.data.include_details,
    });

    // 4. Retourner le PDF directement (téléchargement)
    const filename = `etorf-rapport-${result.data.frequency}-${new Date().toISOString().slice(0, 10)}.pdf`;

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: any) {
    console.error('Erreur API Report Generate:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
      }
