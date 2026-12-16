import { createAdminClient } from '@/lib/supabase/admin';
import { CreateOfferInput, UpdateOfferInput } from '@/lib/api/schemas/offer';

// Récupère le fund_receiver d'un projet (via project_id ou freelance_id)
export async function getReceiverFromProject(
  projectId: string | null,
  freelanceId: string | null
) {
  const supabase = createAdminClient() as any;

  let query = supabase.from('fund_receivers').select('id, account_id, kind, status');

  if (projectId) {
    query = query.eq('project_id', projectId);
  } else if (freelanceId) {
    query = query.eq('freelance_id', freelanceId);
  } else {
    throw new Error('projectId ou freelanceId requis');
  }

  const { data, error } = await query.single();
  if (error || !data) throw new Error('Receiver introuvable');
  return data;
}

export async function createOffer(receiverId: string, data: CreateOfferInput) {
  const supabase = createAdminClient() as any;

  const { data: offer, error } = await supabase
    .from('offers')
    .insert({
      receiver_id: receiverId,
      name: data.name,
      description: data.description || null,
      price: data.price,
      delivery_type: data.delivery_type,
      delivery_mechanism: data.delivery_mechanism || null,
      delivery_interval_hours: data.delivery_interval_hours || null,
      delivery_details: data.delivery_details || null,
      active: data.active ?? true,
      sort_order: data.sort_order ?? 0,
    })
    .select()
    .single();

  if (error) throw new Error(`Erreur création offre : ${error.message}`);
  return offer;
}

export async function updateOffer(offerId: string, data: UpdateOfferInput) {
  const supabase = createAdminClient() as any;

  const updates: any = {};
  if (data.name !== undefined) updates.name = data.name;
  if (data.description !== undefined) updates.description = data.description;
  if (data.price !== undefined) updates.price = data.price;
  if (data.delivery_type !== undefined) updates.delivery_type = data.delivery_type;
  if (data.delivery_mechanism !== undefined) updates.delivery_mechanism = data.delivery_mechanism;
  if (data.delivery_interval_hours !== undefined) updates.delivery_interval_hours = data.delivery_interval_hours;
  if (data.delivery_details !== undefined) updates.delivery_details = data.delivery_details;
  if (data.active !== undefined) updates.active = data.active;
  if (data.sort_order !== undefined) updates.sort_order = data.sort_order;

  const { data: offer, error } = await supabase
    .from('offers')
    .update(updates)
    .eq('id', offerId)
    .select()
    .single();

  if (error) throw new Error(`Erreur mise à jour offre : ${error.message}`);
  return offer;
}

export async function archiveOffer(offerId: string) {
  const supabase = createAdminClient() as any;

  const { data: offer, error } = await supabase
    .from('offers')
    .update({ active: false, archived_at: new Date().toISOString() })
    .eq('id', offerId)
    .select()
    .single();

  if (error) throw new Error(`Erreur archivage offre : ${error.message}`);
  return offer;
}

export async function listOffers(receiverId: string, includeArchived = false) {
  const supabase = createAdminClient() as any;

  let query = supabase
    .from('offers')
    .select(
      'id, name, description, price, currency, delivery_type, delivery_mechanism, delivery_interval_hours, delivery_details, active, archived_at, sort_order, created_at, updated_at'
    )
    .eq('receiver_id', receiverId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (!includeArchived) {
    query = query.is('archived_at', null);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Erreur listage offres : ${error.message}`);
  return data || [];
}
