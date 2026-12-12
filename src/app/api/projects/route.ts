import { NextRequest } from 'next/server';
import { createProjectSchema } from '@/lib/api/schemas/project';
import { createProject } from '@/lib/services/project-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

export async function POST(req: NextRequest) {
  try {
    // 1. Vérification de la session utilisateur
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    // 2. On récupère les données
    const body = await req.json();

    // 3. On injecte l'account_id authentifié dans les données à valider
    // Cela empêche un utilisateur de créer un projet pour quelqu'un d'autre.
    const payload = {
      ...body,
      account_id: user.account_id, 
    };

    // 4. On valide avec Zod
    const result = createProjectSchema.safeParse(payload);
    if (!result.success) {
      return apiZodError(result.error);
    }

    // 5. On crée le projet via le service
    const { project, secret_key } = await createProject(result.data);

    // 6. On retourne le succès
    return apiSuccess({
      message: 'Projet créé avec succès. Conservez bien votre clé secrète.',
      project: {
        id: (project as any).id,
        name: (project as any).name,
        public_key: (project as any).public_key,
        status: (project as any).status,
      },
      secret_key: secret_key,
    }, 201);

  } catch (error: any) {
    console.error('Erreur API Projects:', error);
    return apiError(error.message || 'Erreur interne du serveur', 500);
  }
}
