import { NextRequest } from 'next/server';
import { createProjectSchema } from '@/lib/api/schemas/project';
import { createProject } from '@/lib/services/project-service';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';

export async function POST(req: NextRequest) {
  try {
    // 1. On récupère les données
    const body = await req.json();

    // 2. On valide avec Zod
    const result = createProjectSchema.safeParse(body);
    if (!result.success) {
      return apiZodError(result.error);
    }

    // 3. On crée le projet via le service
    const { project, secret_key } = await createProject(result.data);

    // 4. On retourne le succès (avec le secret en clair)
    return apiSuccess({
      message: 'Projet créé avec succès. Conservez bien votre clé secrète, elle ne sera plus affichée.',
      project: {
        id: project.id,
        name: project.name,
        public_key: project.public_key,
        status: project.status,
      },
      secret_key: secret_key,
    }, 201);

  } catch (error: any) {
    console.error('Erreur API Projects:', error);
    return apiError(error.message || 'Erreur interne du serveur', 500);
  }
}
