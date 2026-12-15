import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { CreateProjectInput } from '@/lib/api/schemas/project';

export async function createProject(data: CreateProjectInput) {
  const supabase = createAdminClient() as any;

  // 1. Génération des clés
  const rawSecret = crypto.randomBytes(32).toString('hex');
  const secretKey = `sk_live_${rawSecret}`;
  const publicKey = `pk_live_${crypto.randomBytes(16).toString('hex')}`;

  // 2. Hachage pour stockage sécurisé
  const secretHash = crypto.createHash('sha256').update(secretKey).digest('hex');
  const secretPrefix = secretKey.substring(0, 12);

  // 3. Sel pour les références
  const referenceSalt = crypto.randomBytes(32).toString('hex');

  // 4. Mapping du type : le projet payout est stocké comme 'marketplace' en base
  // (l'enum project_type n'a que website/app/marketplace/marketplace_seller)
  const dbType = data.type === 'payout' ? 'marketplace' : data.type;

  // 5. Insertion en base
  const { data: project, error } = await supabase
    .from('projects')
    .insert({
      account_id: data.account_id,
      type: dbType,
      status: 'pending_review',
      name: data.name,
      description: data.description,
      site_url: data.site_url || null,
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

  // 6. Si payout, forcer le fund_receiver.kind = 'payout' (sinon il devient 'marketplace')
  if (data.type === 'payout' && project) {
    await supabase
      .from('fund_receivers')
      .update({ kind: 'payout' })
      .eq('project_id', project.id);
  }

  return {
    project,
    secret_key: secretKey,
  };
}
