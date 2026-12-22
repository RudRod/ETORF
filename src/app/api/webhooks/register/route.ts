import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

// =====================================================================
// Validation URL — interdire les adresses privées / locales
// =====================================================================

function isForbiddenUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase();

    // Interdire localhost / 127.x
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0') {
      return true;
    }

    // Interdire les IPs privées (192.168.*, 10.*, 172.16-31.*)
    const ipMatch = hostname.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
    if (ipMatch) {
      const [, a, b] = ipMatch.map(Number);
      if (a === 10) return true;
      if (a === 192 && b === 168) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 169 && b === 254) return true; // link-local
    }

    // Interdire les domaines .local, .internal
    if (hostname.endsWith('.local') || hostname.endsWith('.internal')) {
      return true;
    }

    return false;
  } catch {
    return true;
  }
}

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
    })
    .refine((url) => !isForbiddenUrl(url), {
      message: 'URL interdite (localhost, IP privée ou domaine local)',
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
    return apiError('Erreur interne', 500);
  }
}

// =====================================================================
// DELETE — Supprimer l'URL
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

      return apiSuccess({ message: 'Webhook désactivé', project_id });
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

    return apiSuccess({ message: 'Webhook désactivé', freelance_id });
  } catch (error: any) {
    console.error('Erreur API Webhook Register DELETE:', error);
    return apiError('Erreur interne', 500);
  }
}
