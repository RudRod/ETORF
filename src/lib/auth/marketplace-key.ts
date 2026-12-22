import 'server-only';
import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export type MarketplaceAuthResult =
  | {
      ok: true;
      marketplace: {
        project_id: string;
        account_id: string;
        display_name: string;
        public_key: string;
      };
    }
  | {
      ok: false;
      error: string;
      status: number;
    };

/**
 * Authentifie une marketplace à partir des headers :
 * - X-ETORF-Public-Key : pk_live_...
 * - X-ETORF-Secret-Key : sk_live_...
 *
 * Vérifie que :
 * - Le projet existe (type = 'marketplace', status = 'active')
 * - Le hash du secret fourni correspond au secret_key_hash stocké
 */
export async function authenticateMarketplace(
  req: NextRequest
): Promise<MarketplaceAuthResult> {
  const publicKey = req.headers.get('x-etorf-public-key');
  const secretKey = req.headers.get('x-etorf-secret-key');

  if (!publicKey || !secretKey) {
    return {
      ok: false,
      error: 'Headers X-ETORF-Public-Key et X-ETORF-Secret-Key requis',
      status: 401,
    };
  }

  const supabase = createAdminClient() as any;

  // 1. Retrouver le projet marketplace par sa clé publique
  const { data: project } = await supabase
    .from('projects')
    .select('id, account_id, name, public_key, secret_key_hash, type, status')
    .eq('public_key', publicKey)
    .eq('type', 'marketplace')
    .single();

  if (!project) {
    return {
      ok: false,
      error: 'Marketplace introuvable ou clé publique invalide',
      status: 401,
    };
  }

  if (project.status !== 'active') {
    return {
      ok: false,
      error: 'Marketplace non active',
      status: 403,
    };
  }

  // 2. Vérifier le secret (comparaison hash)
  const providedHash = crypto.createHash('sha256').update(secretKey).digest('hex');

  if (providedHash !== project.secret_key_hash) {
    return {
      ok: false,
      error: 'Clé secrète invalide',
      status: 401,
    };
  }

  return {
    ok: true,
    marketplace: {
      project_id: project.id,
      account_id: project.account_id,
      display_name: project.name,
      public_key: project.public_key,
    },
  };
}
