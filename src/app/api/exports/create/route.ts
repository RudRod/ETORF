import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { exportReceiverData } from '@/lib/exports/data-exporter';
import { apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

const exportSchema = z.object({
  receiver_id: z.string().uuid('Receiver ID invalide'),
  format: z.enum(['csv', 'json']).default('csv'),
  period_start: z.string().datetime().optional(),
  period_end: z.string().datetime().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = exportSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const { receiver_id, format, period_start, period_end } = result.data;

    // Vérifier la propriété du receiver
    const supabase = createAdminClient() as any;
    const { data: receiver } = await supabase
      .from('fund_receivers')
      .select('account_id, display_name')
      .eq('id', receiver_id)
      .single();

    if (!receiver) return apiError('Receiver introuvable', 404);
    if (receiver.account_id !== user.account_id && user.role !== 'admin') {
      return apiError('Non autorisé', 403);
    }

    // Générer l'export
    const exported = await exportReceiverData({
      receiverId: receiver_id,
      format,
      periodStart: period_start,
      periodEnd: period_end,
    });

    // Enregistrer un job dans data_exports (pour traçabilité)
    await supabase.from('data_exports').insert({
      receiver_id,
      requested_by: user.account_id,
      format,
      status: 'ready',
      ready_at: new Date().toISOString(),
      period_start: period_start || null,
      period_end: period_end || null,
      file_size_bytes: Buffer.byteLength(exported.content, 'utf8'),
    });

    // Retourner le fichier en téléchargement
    return new Response(exported.content, {
      status: 200,
      headers: {
        'Content-Type': exported.mimeType,
        'Content-Disposition': `attachment; filename="${exported.filename}"`,
        'Cache-Control': 'no-store',
        'X-Export-Stats': JSON.stringify(exported.stats),
      },
    });
  } catch (error: any) {
    console.error('Erreur API Export Create:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
  }
