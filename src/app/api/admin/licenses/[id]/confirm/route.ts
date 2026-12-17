import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

const confirmSchema = z.object({
  payment_reference: z.string().max(200).optional().nullable(),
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
    const result = confirmSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;

    // 1. Récupérer la licence
    const { data: license, error: licErr } = await supabase
      .from('licenses')
      .select('id, receiver_id, kind, entity_kind, tier, amount, status')
      .eq('id', params.id)
      .single();

    if (licErr || !license) return apiError('Licence introuvable', 404);

    if (license.status !== 'pending') {
      return apiError('Cette licence a déjà été traitée', 400);
    }

    const now = new Date();

    // 2. Calculer la période selon le type
    let periodStart: Date | null = null;
    let periodEnd: Date | null = null;

    if (license.kind === 'license_monthly') {
      periodStart = now;
      periodEnd = new Date(now);
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    } else if (license.kind === 'license_yearly') {
      periodStart = now;
      periodEnd = new Date(now);
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    }

    // 3. Mettre à jour la licence
    await supabase
      .from('licenses')
      .update({
        status: 'paid',
        paid_at: now.toISOString(),
        payment_reference:
          result.data.payment_reference || `ADMIN_${Date.now()}`,
        period_start: periodStart?.toISOString() || null,
        period_end: periodEnd?.toISOString() || null,
      })
      .eq('id', params.id);

    // 4. Si c'est une licence (mensuelle/annuelle) → prolonger le receiver
    if (periodEnd) {
      await supabase
        .from('fund_receivers')
        .update({
          license_paid_until: periodEnd.toISOString(),
          tier: license.tier,
        })
        .eq('id', license.receiver_id);
    }

    // 5. Si c'est une clé initiale → marquer key_paid_at
    if (license.kind === 'key_initial') {
      const { data: receiver } = await supabase
        .from('fund_receivers')
        .select('project_id, freelance_id')
        .eq('id', license.receiver_id)
        .single();

      if (receiver?.project_id) {
        await supabase
          .from('projects')
          .update({ key_paid_at: now.toISOString() })
          .eq('id', receiver.project_id);
      }
      if (receiver?.freelance_id) {
        await supabase
          .from('freelance_sellers')
          .update({ key_paid_at: now.toISOString() })
          .eq('id', receiver.freelance_id);
      }
    }

    // 6. Log audit
    await supabase.from('audit_log').insert({
      actor_type: 'account',
      actor_id: user.account_id,
      action: 'license.confirmed_manually',
      target_table: 'licenses',
      target_id: params.id,
      after: {
        status: 'paid',
        period_end: periodEnd?.toISOString() || null,
        payment_reference: result.data.payment_reference || null,
      },
    });

    return apiSuccess({
      message: 'Licence confirmée et activée',
      license_id: params.id,
      period_end: periodEnd?.toISOString() || null,
    });
  } catch (error: any) {
    console.error('Erreur API Confirm License:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
        }
