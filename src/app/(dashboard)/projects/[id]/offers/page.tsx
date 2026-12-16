import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import OfferManager from './OfferManager';

export default async function ProjectOffersPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient() as any;

  // Vérifier que le projet appartient au user
  const { data: project } = await admin
    .from('projects')
    .select('id, name, account_id, type')
    .eq('id', params.id)
    .single();

  if (!project || project.account_id !== user.id) {
    notFound();
  }

  // Récupérer les offres
  const { data: offers } = await admin
    .from('offers')
    .select('*')
    .eq('receiver_id', (
      await admin
        .from('fund_receivers')
        .select('id')
        .eq('project_id', params.id)
        .single()
    ).data?.id)
    .is('archived_at', null)
    .order('sort_order', { ascending: true });

  return (
    <div className="container-page py-10">
      <Link
        href="/dashboard"
        className="text-sm text-etorf-primary hover:underline mb-4 inline-block"
      >
        ← Retour au tableau de bord
      </Link>

      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-etorf-neutral-900">
            {project.name}
          </h1>
          <p className="text-etorf-neutral-500 text-sm mt-1">
            Catalogue d'offres
          </p>
        </div>
      </div>

      <OfferManager projectId={params.id} initialOffers={offers || []} />
    </div>
  );
}
