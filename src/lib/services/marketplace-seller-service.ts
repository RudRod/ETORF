import 'server-only';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { CreateMarketplaceSellerInput } from '@/lib/api/schemas/marketplace-seller';

export async function createMarketplaceSeller(
  marketplaceProjectId: string,
  marketplaceAccountId: string,
  data: CreateMarketplaceSellerInput
) {
  const supabase = createAdminClient() as any;

  // 1. Vérifier que l'email n'est pas déjà utilisé
  const { data: existingAccount } = await supabase
    .from('accounts')
    .select('id')
    .eq('email', data.email)
    .single();

  if (existingAccount) {
    throw new Error('Cet email est déjà utilisé par un autre compte');
  }

  // 2. Générer les clés API du vendeur
  const rawSecret = crypto.randomBytes(32).toString('hex');
  const secretKey = `sk_live_${rawSecret}`;
  const publicKey = `pk_live_${crypto.randomBytes(16).toString('hex')}`;
  const secretHash = crypto.createHash('sha256').update(secretKey).digest('hex');
  const secretPrefix = secretKey.substring(0, 12);
  const referenceSalt = crypto.randomBytes(32).toString('hex');

  // 3. Générer un mot de passe temporaire pour le compte vendeur
  const tempPassword = crypto.randomBytes(12).toString('base64url');

  // 4. Créer le compte vendeur dans accounts
  const { data: account, error: accErr } = await supabase
    .from('accounts')
    .insert({
      email: data.email,
      full_name: data.full_name,
      phone: data.phone || null,
      role: 'developer', // Le vendeur est techniquement un compte dev
      status: 'pending',
    })
    .select('id')
    .single();

  if (accErr) throw new Error(`Erreur création compte : ${accErr.message}`);

  // 5. Créer le projet fille (marketplace_seller)
  const { data: project, error: projErr } = await supabase
    .from('projects')
    .insert({
      account_id: account.id,
      type: 'marketplace_seller',
      status: 'pending_review',
      name: data.display_name,
      description: data.description || null,
      site_url: data.site_url || null,
      emergency_phone: data.phone || '+22900000000',
      parent_marketplace_id: marketplaceProjectId,
      public_key: publicKey,
      secret_key_hash: secretHash,
      secret_key_prefix: secretPrefix,
      reference_control_salt: referenceSalt,
      reference_length: 6,
    })
    .select('id, public_key')
    .single();

  if (projErr) throw new Error(`Erreur création projet : ${projErr.message}`);

  // 6. Créer le lien marketplace_sellers
  const { data: seller, error: sellerErr } = await supabase
    .from('marketplace_sellers')
    .insert({
      marketplace_id: marketplaceProjectId,
      project_id: project.id,
      account_id: account.id,
      status: 'pending',
    })
    .select('id')
    .single();

  if (sellerErr) throw new Error(`Erreur lien vendeur : ${sellerErr.message}`);

  // 7. Créer la licence de clé (paiement via ETORF)
  // Le vendeur doit payer sa clé d'ouverture (2 000 FCFA) via le portail ETORF
  // de la marketplace. Pour l'instant, on crée une licence en attente.
  const { error: licErr } = await supabase
    .from('licenses')
    .insert({
      receiver_id: null, // Sera lié au fund_receiver du vendeur quand activé
      kind: 'key_initial',
      entity_kind: 'freelance_seller', // Les vendeurs = même grille que freelance
      tier: 0,
      amount: 2000, // Clé vendeur marketplace
      status: 'pending',
      metadata: {
        seller_id: seller.id,
        marketplace_id: marketplaceProjectId,
        source: 'marketplace_api',
        note: 'Paiement via portail ETORF de la marketplace',
      },
    });

  if (licErr) {
    console.warn('Licence key_initial non créée (non bloquant):', licErr.message);
  }

  return {
    seller_id: seller.id,
    account_id: account.id,
    project_id: project.id,
    public_key: project.public_key,
    secret_key: secretKey, // ⚠️ Affiché UNE SEULE FOIS
    temp_password: tempPassword,
    marketplace_id: marketplaceProjectId,
  };
}

export async function listMarketplaceSellers(marketplaceProjectId: string) {
  const supabase = createAdminClient() as any;

  const { data, error } = await supabase
    .from('marketplace_sellers')
    .select(
      `id, status, created_at, license_paid_until,
       projects(id, name, type, status, public_key),
       accounts(id, email, full_name, phone, status)`
    )
    .eq('marketplace_id', marketplaceProjectId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Erreur listing vendeurs : ${error.message}`);
  return data || [];
}
