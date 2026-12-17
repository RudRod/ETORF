import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

const updateSchema = z.object({
  status: z.enum(['active', 'suspended', 'pending_review', 'closed']),
  reason: z.string().max(500).optional(),
});

export async function PATCH(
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
    const result = updateSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;

    // Utiliser les fonctions dédiées selon le statut
    if (result.data.status === 'suspended') {
      await supabase.rpc('fn_suspend_receiver', {
        p_receiver_id: params.id,
        p_reason: result.data.reason || 'Suspension manuelle par admin',
      });
    } else {
      const updates: any = { status: result.data.status };
      if (result.data.status === 'active') {
        updates.suspended_at = null;
        updates.suspended_reason = null;
      }
      await supabase
        .from('fund_receivers')
        .update(updates)
        .eq('id', params.id);

      // Propager sur le projet/freelance
      const { data: receiver } = await supabase
        .from('fund_receivers')
        .select('project_id, freelance_id')
        .eq('id', params.id)
        .single();

      if (receiver?.project_id) {
        await supabase
          .from('projects')
          .update({ status: result.data.status })
          .eq('id', receiver.project_id);
      }
      if (receiver?.freelance_id) {
        await supabase
          .from('freelance_sellers')
          .update({ status: result.data.status })
          .eq('id', receiver.freelance_id);
      }
    }

    // Log audit
    await supabase.from('audit_log').insert({
      actor_type: 'account',
      actor_id: user.account_id,
      action: `receiver.${result.data.status}`,
      target_table: 'fund_receivers',
      target_id: params.id,
      after: { status: result.data.status, reason: result.data.reason },
    });

    return apiSuccess({
      message: `Statut mis à jour : ${result.data.status}`,
      receiver_id: params.id,
    });
  } catch (error: any) {
    console.error('Erreur API Admin Receiver PATCH:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
