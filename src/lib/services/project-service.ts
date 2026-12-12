import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { CreateProjectInput } from '@/lib/api/schemas/project';

export async function createProject(data: CreateProjectInput) {
  const supabase = createAdminClient();

  // 1. Génération des clés
  const rawSecret = crypto.randomBytes(32).toString('hex');
  const secretKey = `sk_live_${rawSecret}`;
  const publicKey = `pk_live_${crypto.randomBytes(16).toString('hex')}`;
  
  // 2. Hachage pour stockage sécurisé
  const secretHash = crypto.createHash('sha256').update(secretKey).digest('hex');
  const secretPrefix = secretKey.substring(0, 12);
  
  // 3. Sel pour les références (HMAC)
  const referenceSalt = crypto.randomBytes(32).toString('hex');

  // 4. Insertion en base
  const { data: project, error } = await supabase
    .from('projects')
    .insert({
      account_id: data.account_id,
      type: data.type,
      status: 'pending_review',
      name: data.name,
      description: data.description,
      site_url: data.site_url,
      emergency_phone: data.emergency_phone,
      public_key: publicKey,
      secret_key_hash: secretHash,
      secret_key_prefix: secretPrefix,
      reference_control_salt: referenceSalt,
      reference_length: 6,
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Erreur de base de données : ${error.message}`);
  }

  // On force le type ici pour éviter l'erreur TypeScript 'never'
  // tant que les vrais types de la base ne sont pas générés.
  const createdProject = project as any;

  return {
    project: createdProject,
    secret_key: secretKey,
  };
}
