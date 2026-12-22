import { z } from 'zod';

export const caseASchema = z.object({
  reference: z.string().regex(/^\d{6,8}$/, 'Référence invalide (6 ou 8 chiffres)'),
  client_email: z.string().email('Email invalide'),
  client_phone: z.string().optional(),
  reason: z.string().min(10, 'Décrivez le problème (10 caractères min)').max(1000),
  evidence_urls: z.array(z.string().url()).max(5).optional(),
}).strict();

export const caseBSchema = z.object({
  reference: z.string().regex(/^\d{6,8}$/, 'Référence invalide'),
  client_email: z.string().email('Email invalide'),
  client_phone: z.string().optional(),
  reason: z.string().min(10, 'Décrivez le problème (10 caractères min)').max(1000),
  evidence_urls: z.array(z.string().url()).max(5).optional(),
}).strict();

export const caseCSchema = z.object({
  reason: z.string().min(20, 'Décrivez précisément la fraude (20 caractères min)').max(2000),
  evidence_urls: z.array(z.string().url()).max(10).optional(),
}).strict();

export const payoutCaseASchema = z.object({
  reference: z.string().regex(/^\d{6,8}$/, 'Référence invalide'),
  recipient_phone: z.string().regex(/^\+[1-9][0-9]{6,14}$/, 'Numéro international requis'),
  reason: z.string().min(10, 'Décrivez le problème').max(1000),
  identity_document_url: z.string().url('Pièce d\'identité requise'),
  balance_proof_url: z.string().url('Capture du solde requise'),
}).strict();

export const receiverResponseSchema = z.object({
  response: z.enum(['confirmed', 'disconfirmed', 'partial']),
  note: z.string().max(1000).optional(),
  evidence_urls: z.array(z.string().url()).max(5).optional(),
}).strict();

export const adminDecisionSchema = z.object({
  resolution_code: z.enum([
    'validated',
    'rejected',
    'refund_not_applicable',
    'suspended',
    'complaint_filed',
    'closed_no_action',
  ]),
  resolution: z.string().min(10, 'Décrivez la décision').max(2000),
  suspend_receiver: z.boolean().optional().default(false),
  issue_warning: z.boolean().optional().default(false),
  warning_reason: z.string().max(500).optional(),
}).strict();

export type CaseAInput = z.infer<typeof caseASchema>;
export type CaseBInput = z.infer<typeof caseBSchema>;
export type CaseCInput = z.infer<typeof caseCSchema>;
export type PayoutCaseAInput = z.infer<typeof payoutCaseASchema>;
export type ReceiverResponseInput = z.infer<typeof receiverResponseSchema>;
export type AdminDecisionInput = z.infer<typeof adminDecisionSchema>;
