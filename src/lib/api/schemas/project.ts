import { z } from 'zod';

export const createProjectSchema = z.object({
  type: z.enum(['website', 'app', 'marketplace', 'payout']),
  name: z.string().min(2, 'Le nom doit faire au moins 2 caractères').max(100),
  description: z.string().optional(),
  site_url: z.string().url('URL invalide').optional(),
  emergency_phone: z
    .string()
    .regex(/^\+[1-9][0-9]{6,14}$/, 'Format international requis (ex: +229XXXXXXXX)'),
  account_id: z.string().uuid('ID de compte invalide'),
}).refine((data) => {
  // Pour website, app, marketplace : URL obligatoire
  if (data.type === 'website' || data.type === 'app' || data.type === 'marketplace') {
    return !!data.site_url;
  }
  // Pour payout : pas d'URL requise
  return true;
}, {
  message: "L'URL est obligatoire pour ce type de projet",
  path: ['site_url'],
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
