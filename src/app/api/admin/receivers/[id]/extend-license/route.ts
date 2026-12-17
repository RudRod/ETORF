import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

const extendSchema = z.object({
  days: z.number().int().min(1).max(365),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    if (user.role !== 'admin') {
      return apiError('Réservé aux administrateurs ETORF', 403);
    }

    const body = await req.json();
    const result = extendSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;

    const { data: receiver } = await supabase
      .from('fund_receivers')
      .select('license_paid_until')
      .eq('id', params.id)
      .single();

    if (!receiver) return apiError('Receiver introuvable', 404);

    // Calculer la nouvelle date
    const baseDate = receiver.license_paid_until
      ? new Date(receiver.license_paid_until)
      : new Date();
    const now = new Date();

    // Si la licence est expirée, on repart de maintenant
    const startDate = baseDate < now ? now : baseDate;
    const newEnd = new Date(startDate);
    newEnd.setDate(newEnd.getDate() + result.data.days);

    await supabase
      .from('fund_receivers')
      .update({ license_paid_until: newEnd.toISOString() })
      .eq('id', params.id);

    // Propager sur le projet/freelance
    const { data: fullReceiver } = await supabase
      .from('fund_receivers')
      .select('project_id, freelance_id')
      .eq('id', params.id)
      .single();

    if (fullReceiver?.project_id) {
      await supabase
        .from('projects')
        .update({ license_paid_until: newEnd.toISOString() })
        .eq('id', fullReceiver.project_id);
    }
    if (fullReceiver?.freelance_id) {
      await supabase
        .from('freelance_sellers')
        .update({ license_paid_until: newEnd.toISOString() })
        .eq('id', fullReceiver.freelance_id);
    }

    // Log audit
    await supabase.from('audit_log').insert({
      actor_type: 'account',
      actor_id: user.account_id,
      action: 'receiver.license_extended',
      target_table: 'fund_receivers',
      target_id: params.id,
      before: { license_paid_until: receiver.license_paid_until },
      after: { license_paid_until: newEnd.toISOString(), days: result.data.days },
    });

    return apiSuccess({
      message: `Licence prolongée de ${result.data.days} jours`,
      new_license_end: newEnd.toISOString(),
    });
  } catch (error: any) {
    console.error('Erreur API Extend License:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
          }
