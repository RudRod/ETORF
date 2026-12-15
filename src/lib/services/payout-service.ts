import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { CreateCampaignInput, RegisterRecipientInput } from '@/lib/api/schemas/payout';
import { generateReference } from '@/lib/crypto/reference';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export async function createCampaign(
  accountId: string,
  receiverId: string,
  data: CreateCampaignInput
) {
  const supabase = createAdminClient() as any;

  // Générer un slug unique
  const baseSlug = slugify(data.reason) || 'campagne';
  const suffix = crypto.randomBytes(3).toString('hex'); // 6 caractères
  const slug = `${baseSlug}-${suffix}`;

  const { data: campaign, error } = await supabase
    .from('payout_campaigns')
    .insert({
      receiver_id: receiverId,
      account_id: accountId,
      slug,
      reason: data.reason,
      description: data.description || null,
      default_amount: data.default_amount || null,
      tags: data.tags || [],
      notes: data.notes || null,
      expires_at: data.expires_at || null,
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Erreur création campagne : ${error.message}`);
  }

  return campaign;
}

export async function registerRecipient(
  campaignSlug: string,
  data: RegisterRecipientInput
) {
  const supabase = createAdminClient() as any;

  // 1. Retrouver la campagne par son slug
  const { data: campaign, error: campError } = await supabase
    .from('payout_campaigns')
    .select('id, receiver_id, active, expires_at')
    .eq('slug', campaignSlug)
    .single();

  if (campError || !campaign) {
    throw new Error('Campagne introuvable');
  }

  if (!campaign.active) {
    throw new Error('Cette campagne est fermée');
  }

  if (campaign.expires_at && new Date(campaign.expires_at) < new Date()) {
    throw new Error('Cette campagne a expiré');
  }

  // 2. Créer le destinataire
  const { data: recipient, error: recError } = await supabase
    .from('payout_recipients')
    .insert({
      campaign_id: campaign.id,
      full_name: data.full_name,
      phone: data.phone,
      operator: data.operator,
      display_name_expected: data.display_name_expected,
      amount_expected: data.amount_expected,
      status: 'pending',
    })
    .select()
    .single();

  if (recError) {
    throw new Error(`Erreur enregistrement destinataire : ${recError.message}`);
  }

  return recipient;
}

// Génère une référence unique pour un paiement payout
export async function generatePayoutReference(receiverId: string) {
  const supabase = createAdminClient() as any;

  const { data, error } = await supabase.rpc('fn_next_reference', {
    p_receiver_id: receiverId,
  });

  if (error || !data || !data[0]) {
    throw new Error(`Erreur génération référence : ${error?.message}`);
  }

  return data[0] as { reference: string; sequence: number; length: number };
}
