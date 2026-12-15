import { z } from 'zod';

// Création d'une campagne de rémunération (par le payeur)
export const createCampaignSchema = z.object({
  reason: z.string().min(2, 'Motif requis').max(200),
  description: z.string().max(1000).optional(),
  default_amount: z.number().positive().optional(),
  tags: z.array(z.string()).max(10).optional(),
  notes: z.string().max(1000).optional(),
  expires_at: z.string().datetime().optional(),
});

// Enregistrement d'un destinataire (public, via le lien de campagne)
export const registerRecipientSchema = z.object({
  full_name: z.string().min(2, 'Nom requis').max(100),
  phone: z.string().regex(/^\+[1-9][0-9]{6,14}$/, 'Numéro international requis (ex: +229XXXXXXXX)'),
  operator: z.string().min(2, 'Opérateur requis').max(50),
  display_name_expected: z.string().min(2, 'Nom affiché requis').max(100),
  amount_expected: z.number().positive('Le montant doit être positif'),
});

// Confirmation manuelle par le payeur (mode web)
export const confirmPayoutSchema = z.object({
  name_match: z.boolean().refine((v) => v === true, {
    message: 'Vous devez confirmer que le nom du receveur correspond',
  }),
  transaction_id: z.string().min(4, 'ID de transaction requis').max(100),
});

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type RegisterRecipientInput = z.infer<typeof registerRecipientSchema>;
export type ConfirmPayoutInput = z.infer<typeof confirmPayoutSchema>;
