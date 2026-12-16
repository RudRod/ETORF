import { z } from 'zod';

export const createOfferSchema = z
  .object({
    name: z.string().min(2, 'Nom requis').max(200),
    description: z.string().max(2000).optional(),
    price: z.number().positive('Le prix doit être positif'),
    delivery_type: z.enum(['before_payment', 'after_payment'], {
      errorMap: () => ({
        message: 'Précisez si la livraison a lieu avant ou après paiement',
      }),
    }),
    delivery_mechanism: z
      .enum(['automatic', 'manual'])
      .optional(),
    delivery_interval_hours: z
      .number()
      .int()
      .min(1, 'Minimum 1 heure')
      .max(720, 'Maximum 720 heures (30 jours)')
      .optional(),
    delivery_details: z.string().max(2000).optional(),
    active: z.boolean().optional().default(true),
    sort_order: z.number().int().min(0).optional().default(0),
  })
  .refine(
    (data) => {
      // Si livraison après paiement → mechanism + interval obligatoires
      if (data.delivery_type === 'after_payment') {
        return (
          data.delivery_mechanism !== undefined &&
          data.delivery_interval_hours !== undefined
        );
      }
      return true;
    },
    {
      message:
        'Pour une livraison après paiement, précisez le mécanisme (automatique ou manuel) et l\'intervalle de temps',
      path: ['delivery_mechanism'],
    }
  );

export const updateOfferSchema = createOfferSchema.partial();

export type CreateOfferInput = z.infer<typeof createOfferSchema>;
export type UpdateOfferInput = z.infer<typeof updateOfferSchema>;
