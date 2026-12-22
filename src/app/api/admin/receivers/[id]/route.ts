import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { isOriginValid, csrfErrorResponse } from '@/lib/security/csrf';
import { logSecurityEvent } from '@/lib/audit/security-logger';

const updateSchema = z.object({
  status: z.enum(['active', 'suspended', 'pending_review', 'closed']),
  reason: z.string().max(500).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // 1. CSRF check
    if (!isOriginValid(req)) {
      await logSecurityEvent('csrf_blocked', req, {
        action: 'admin.receiver.update',
        reason: 'Origin invalide',
      });
      return csrfErrorResponse();
    }

    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    if (user.role !== 'admin') {
      await logSecurityEvent('auth_forbidden', req, {
        account_id: user.account_id,
        email: user.email,
        action: 'admin.receiver.update',
        reason: 'Rôle non admin',
      });
      return apiError('Réservé aux administrateurs ETORF', 403);
    }

    const body = await req.json();
    const result = updateSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;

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
    return apiError('Erreur interne', 500);
  }
}
