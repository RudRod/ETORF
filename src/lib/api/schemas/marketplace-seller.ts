import { z } from 'zod';

export const createMarketplaceSellerSchema = z.object({
  full_name: z.string().min(2, 'Nom complet requis').max(100),
  email: z.string().email('Email invalide'),
  phone: z.string().regex(/^\+[1-9][0-9]{6,14}$/, 'Format international requis').optional(),
  display_name: z.string().min(2, 'Nom de boutique requis').max(100),
  description: z.string().max(500).optional(),
  site_url: z.string().url('URL invalide').optional(),
});

export type CreateMarketplaceSellerInput = z.infer<typeof createMarketplaceSellerSchema>;
