import { z } from 'zod';

export const createOfferSchema = z.object({
  name: z.string().min(2, 'Nom requis').max(200),
  description: z.string().max(2000).optional(),
  price: z.number().positive('Le prix doit être positif'),
  delivery_type: z.enum(['before_payment', 'after_payment'], {
    errorMap: () => ({ message: 'Précisez si la livraison a lieu avant ou après paiement' }),
  }),
  delivery_details: z.string().max(2000).optional(),
  active: z.boolean().optional().default(true),
  sort_order: z.number().int().min(0).optional().default(0),
});

export const updateOfferSchema = createOfferSchema.partial();

export type CreateOfferInput = z.infer<typeof createOfferSchema>;
export type UpdateOfferInput = z.infer<typeof updateOfferSchema>;
