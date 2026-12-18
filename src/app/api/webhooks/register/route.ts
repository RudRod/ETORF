import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { sendWebhook } from '@/lib/security/webhook';

// =====================================================================
// Schémas
// =====================================================================

const registerSchema = z.object({
  project_id: z.string().uuid().optional(),
  freelance_id: z.string().uuid().optional(),
  webhook_url: z
    .string()
    .url('URL invalide')
    .refine((url) => url.startsWith('https://'), {
      message: 'Le webhook doit utiliser HTTPS',
    }),
});

const deleteSchema = z.object({
  project_id: z.string().uuid().optional(),
  freelance_id: z.string().uuid().optional(),
});

// =====================================================================
// POST — Enregistrer/configurer l'URL
// =====================================================================

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = registerSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const { project_id, freelance_id, webhook_url } = result.data;

    if (!project_id && !freelance_id) {
      return apiError('project_id ou freelance_id requis', 400);
    }

    const supabase = createAdminClient() as any;

    // Vérification de propriété + mise à jour
    if (project_id) {
      const { data: project } = await supabase
        .from('projects')
        .select('account_id')
        .eq('id', project_id)
        .single();

      if (!project || project.account_id !== user.account_id) {
        return apiError('Projet introuvable ou non autorisé', 403);
      }

      await supabase
        .from('projects')
        .update({ webhook_url })
        .eq('id', project_id);

      return apiSuccess({
        message: 'URL de webhook enregistrée',
        project_id,
        webhook_url,
      });
    }

    // freelance_id
    const { data: freelance } = await supabase
      .from('freelance_sellers')
      .select('account_id')
      .eq('id', freelance_id!)
      .single();

    if (!freelance || freelance.account_id !== user.account_id) {
      return apiError('Freelance introuvable ou non autorisé', 403);
    }

    await supabase
      .from('freelance_sellers')
      .update({ webhook_url })
      .eq('id', freelance_id!);

    return apiSuccess({
      message: 'URL de webhook enregistrée',
      freelance_id,
      webhook_url,
    });
  } catch (error: any) {
    console.error('Erreur API Webhook Register POST:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}

// =====================================================================
// DELETE — Supprimer l'URL (désactiver les webhooks)
// =====================================================================

export async function DELETE(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const result = deleteSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const { project_id, freelance_id } = result.data;

    if (!project_id && !freelance_id) {
      return apiError('project_id ou freelance_id requis', 400);
    }

    const supabase = createAdminClient() as any;

    if (project_id) {
      const { data: project } = await supabase
        .from('projects')
        .select('account_id')
        .eq('id', project_id)
        .single();

      if (!project || project.account_id !== user.account_id) {
        return apiError('Projet introuvable ou non autorisé', 403);
      }

      await supabase
        .from('projects')
        .update({ webhook_url: null })
        .eq('id', project_id);

      return apiSuccess({
        message: 'Webhook désactivé',
        project_id,
      });
    }

    const { data: freelance } = await supabase
      .from('freelance_sellers')
      .select('account_id')
      .eq('id', freelance_id!)
      .single();

    if (!freelance || freelance.account_id !== user.account_id) {
      return apiError('Freelance introuvable ou non autorisé', 403);
    }

    await supabase
      .from('freelance_sellers')
      .update({ webhook_url: null })
      .eq('id', freelance_id!);

    return apiSuccess({
      message: 'Webhook désactivé',
      freelance_id,
    });
  } catch (error: any) {
    console.error('Erreur API Webhook Register DELETE:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
