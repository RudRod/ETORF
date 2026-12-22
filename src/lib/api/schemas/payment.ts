import { z } from 'zod';

export const submitPaymentSchema = z.object({
  transaction_id: z.string().min(4).max(100),
  client_operator: z.string().min(2).max(50),
  client_email: z.string().email().optional().or(z.literal('')),
  client_country: z.string().length(2).optional(),
  client_currency: z.string().length(3).optional(),
});

export type SubmitPaymentInput = z.infer<typeof submitPaymentSchema>;
