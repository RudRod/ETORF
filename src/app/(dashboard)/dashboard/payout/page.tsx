import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export default async function PayoutDashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient() as any;

  // Récupérer le receiver payout de l'utilisateur
  const { data: receiver } = await admin
    .from('fund_receivers')
    .select('id, status')
    .eq('account_id', user.id)
    .eq('kind', 'payout')
    .single();

  if (!receiver) {
    return (
      <div className="container-page py-10">
        <div className="card p-8 text-center max-w-2xl mx-auto">
          <div className="text-5xl mb-4">🏢</div>
          <h1 className="text-xl font-bold text-etorf-neutral-900 mb-2">
            Aucun projet payout
          </h1>
          <p className="text-etorf-neutral-600 mb-6">
            Pour créer des campagnes de rémunération, vous devez d'abord créer
            votre projet payout.
          </p>
          <Link href="/dashboard" className="btn-primary">
            Retour au tableau de bord
          </Link>
        </div>
      </div>
    );
  }

  // Récupérer les campagnes
  const { data: campaigns } = await admin
    .from('payout_campaigns')
    .select(
      'id, slug, reason, description, active, payment_count, total_paid, created_at, expires_at'
    )
    .eq('receiver_id', receiver.id)
    .order('created_at', { ascending: false });

  return (
    <div className="container-page py-10">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-etorf-neutral-900">
            Campagnes de rémunération
          </h1>
          <p className="text-etorf-neutral-500 text-sm mt-1">
            Créez des campagnes et partagez le lien à vos destinataires
          </p>
        </div>
        <Link href="/dashboard/payout/new" className="btn-primary">
          + Nouvelle campagne
        </Link>
      </div>

      {!campaigns || campaigns.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-5xl mb-4">📢</div>
          <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
            Aucune campagne pour le moment
          </h3>
          <p className="text-etorf-neutral-500 mb-6">
            Créez votre première campagne pour rémunérer vos employés,
            prestataires, partenaires ou faire un don.
          </p>
          <Link href="/dashboard/payout/new" className="btn-primary">
            Créer ma première campagne
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((c: any) => (
            <Link
              key={c.id}
              href={`/dashboard/payout/${c.slug}`}
              className="card-hover p-6 block"
            >
              <div className="flex justify-between items-start mb-3">
                <h3 className="font-semibold text-etorf-neutral-900 truncate">
                  {c.reason}
                </h3>
                <span className={`badge ${c.active ? 'badge-success' : 'badge-neutral'} text-xs`}>
                  {c.active ? 'Active' : 'Fermée'}
                </span>
              </div>
              <div className="text-sm text-etorf-neutral-600 mb-3">
                {c.payment_count} paiement{c.payment_count > 1 ? 's' : ''} ·{' '}
                {Number(c.total_paid).toLocaleString()} FCFA
              </div>
              <div className="text-xs font-mono text-etorf-neutral-400 truncate">
                /c/{c.slug}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
    }
