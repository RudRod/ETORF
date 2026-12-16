import { z } from 'zod';

// =====================================================================
// 1. Receveur précise le temps max de livraison (juste après validation)
// =====================================================================

export const setDeliveryMaxTimeSchema = z.object({
  delivery_max_time_hours: z
    .number()
    .int('Doit être un entier')
    .min(1, 'Minimum 1 heure')
    .max(720, 'Maximum 720 heures (30 jours)'),
});

// =====================================================================
// 2. Receveur confirme la livraison effective
// =====================================================================

export const confirmDeliverySchema = z.object({
  note: z.string().max(1000).optional(),
});

// =====================================================================
// 3. Client confirme la réception de la livraison (public, sans auth)
// Le client n'a pas de compte → il fournit sa référence + son email
// pour prouver qu'il est bien le client de cette transaction.
// =====================================================================

export const clientConfirmDeliverySchema = z.object({
  client_email: z.string().email('Email invalide'),
  note: z.string().max(1000).optional(),
});

// =====================================================================
// Types inférés
// =====================================================================

export type SetDeliveryMaxTimeInput = z.infer<typeof setDeliveryMaxTimeSchema>;
export type ConfirmDeliveryInput = z.infer<typeof confirmDeliverySchema>;
export type ClientConfirmDeliveryInput = z.infer<
  typeof clientConfirmDeliverySchema
>;
