import { NextRequest } from 'next/server';
import { createProjectSchema } from '@/lib/api/schemas/project';
import { createProject } from '@/lib/services/project-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const body = await req.json();

    const payload = {
      ...body,
      account_id: user.account_id,
    };

    const result = createProjectSchema.safeParse(payload);
    if (!result.success) return apiZodError(result.error);

    const { project, secret_key } = await createProject(result.data);

    return apiSuccess(
      {
        message:
          'Projet créé avec succès. Conservez bien votre clé secrète, elle ne sera plus affichée.',
        project: {
          id: (project as any).id,
          name: (project as any).name,
          public_key: (project as any).public_key,
          status: (project as any).status,
        },
        secret_key: secret_key,
      },
      201
    );
  } catch (error: any) {
    console.error('Erreur API Projects:', error);
    return apiError(error.message || 'Erreur interne du serveur', 500);
  }
}
