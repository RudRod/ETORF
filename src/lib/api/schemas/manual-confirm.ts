import { z } from 'zod';

// Confirmation manuelle par cochage des 3 points obligatoires
export const manualConfirmSchema = z.object({
  amount_ok: z.boolean(),
  datetime_ok: z.boolean(),
  operator_ok: z.boolean(),
  // Les 2 points renforçants (optionnels, vérifiés auto si dispo)
  reference_ok: z.boolean().optional(),
  transaction_ok: z.boolean().optional(),
});

// Soumission d'un SMS collé (parsing automatique)
export const pasteSmsSchema = z.object({
  raw_sms: z.string().min(20, 'SMS trop court').max(2000),
  operator_hint: z.string().optional(),
});

export type ManualConfirmInput = z.infer<typeof manualConfirmSchema>;
export type PasteSmsInput = z.infer<typeof pasteSmsSchema>;
