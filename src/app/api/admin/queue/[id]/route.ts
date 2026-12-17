import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

const updateSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved', 'expired']),
  resolution_notes: z.string().max(2000).optional(),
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

    const updates: any = {
      status: result.data.status,
    };

    // Si on prend en charge → assignation à l'admin actuel
    if (result.data.status === 'in_progress') {
      updates.assigned_to = user.account_id;
      updates.assigned_at = new Date().toISOString();
    }

    // Si on résout → log
    if (result.data.status === 'resolved') {
      updates.resolved_at = new Date().toISOString();
      updates.resolved_by = user.account_id;
      updates.resolution_notes = result.data.resolution_notes || null;
    }

    const { error } = await supabase
      .from('admin_queue')
      .update(updates)
      .eq('id', params.id);

    if (error) throw new Error(`Erreur mise à jour : ${error.message}`);

    return apiSuccess({
      message: 'Item mis à jour',
      queue_id: params.id,
      status: result.data.status,
    });
  } catch (error: any) {
    console.error('Erreur API Admin Queue PATCH:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
                  }
