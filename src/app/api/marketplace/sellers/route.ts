import { NextRequest } from 'next/server';
import { createMarketplaceSellerSchema } from '@/lib/api/schemas/marketplace-seller';
import { createMarketplaceSeller, listMarketplaceSellers } from '@/lib/services/marketplace-seller-service';
import { authenticateMarketplace } from '@/lib/auth/marketplace-key';
import { apiSuccess, apiError, apiZodError } from '@/lib/api/response';
import { enforceRateLimit } from '@/lib/security/rate-limit';

// =====================================================================
// POST — Créer un vendeur
// =====================================================================

export async function POST(req: NextRequest) {
  try {
    // Rate limiting par IP
    const rateCheck = await enforceRateLimit(req, 'payoutRegister');
    if (!rateCheck.ok) return rateCheck.response;

    const auth = await authenticateMarketplace(req);
    if (!auth.ok) return apiError(auth.error, auth.status);

    const body = await req.json();
    const result = createMarketplaceSellerSchema.safeParse(body);
    if (!result.success) return apiZodError(result.error);

    const seller = await createMarketplaceSeller(
      auth.marketplace.project_id,
      auth.marketplace.account_id,
      result.data
    );

    return apiSuccess(
      {
        message: 'Vendeur créé avec succès',
        seller: {
          seller_id: seller.seller_id,
          account_id: seller.account_id,
          project_id: seller.project_id,
          public_key: seller.public_key,
          secret_key: seller.secret_key,
          temp_password: seller.temp_password,
        },
        warning:
          '⚠️ La clé secrète et le mot de passe temporaire ne seront PLUS jamais affichés. Transmettez-les au vendeur immédiatement.',
      },
      201
    );
  } catch (error: any) {
    console.error('Erreur API Marketplace Sellers POST:', error);
    return apiError(error.message || 'Erreur interne', 400);
  }
}

// =====================================================================
// GET — Lister les vendeurs
// =====================================================================

export async function GET(req: NextRequest) {
  try {
    const auth = await authenticateMarketplace(req);
    if (!auth.ok) return apiError(auth.error, auth.status);

    const sellers = await listMarketplaceSellers(auth.marketplace.project_id);

    return apiSuccess({ sellers });
  } catch (error: any) {
    console.error('Erreur API Marketplace Sellers GET:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
