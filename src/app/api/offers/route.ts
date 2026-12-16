import { NextRequest } from 'next/server';
import { createOfferSchema } from '@/lib/api/schemas/offer';
import { createOffer, listOffers, getReceiverFromProject } from '@/lib/services/offer-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const { project_id, ...offerData } = body;

    if (!project_id) return apiError('project_id requis', 400);

    // Vérifier que le projet appartient au user
    const supabase = createAdminClient() as any;
    const { data: project } = await supabase
      .from('projects')
      .select('id, account_id')
      .eq('id', project_id)
      .single();

    if (!project || project.account_id !== user.account_id) {
      return apiError('Projet introuvable ou non autorisé', 403);
    }

    const result = createOfferSchema.safeParse(offerData);
    if (!result.success) return apiZodError(result.error);

    const receiver = await getReceiverFromProject(project_id, null);
    const offer = await createOffer(receiver.id, result.data);

    return apiSuccess({ message: 'Offre créée', offer }, 201);
  } catch (error: any) {
    console.error('Erreur API Offers POST:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}

export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const projectId = req.nextUrl.searchParams.get('project_id');
    const includeArchived = req.nextUrl.searchParams.get('archived') === 'true';

    if (!projectId) return apiError('project_id requis', 400);

    const supabase = createAdminClient() as any;
    const { data: project } = await supabase
      .from('projects')
      .select('id, account_id')
      .eq('id', projectId)
      .single();

    if (!project || project.account_id !== user.account_id) {
      return apiError('Projet introuvable ou non autorisé', 403);
    }

    const receiver = await getReceiverFromProject(projectId, null);
    const offers = await listOffers(receiver.id, includeArchived);

    return apiSuccess({ offers });
  } catch (error: any) {
    console.error('Erreur API Offers GET:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
