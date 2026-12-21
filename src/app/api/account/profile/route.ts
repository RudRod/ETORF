import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

const schema = z.object({
  full_name: z.string().min(2).max(100).optional(),
  phone: z.string().regex(/^\+[1-9][0-9]{6,14}$/).optional().or(z.literal('')),
});

export async function PATCH(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = schema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const supabase = createAdminClient() as any;
    const updates: any = {};
    if (result.data.full_name !== undefined) updates.full_name = result.data.full_name;
    if (result.data.phone !== undefined) updates.phone = result.data.phone || null;

    await supabase
      .from('accounts')
      .update(updates)
      .eq('id', user.account_id);

    return apiSuccess({ message: 'Profil mis à jour' });
  } catch (error: any) {
    console.error('Erreur API Profile:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
