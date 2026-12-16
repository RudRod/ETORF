import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) redirect('/login');

  const admin = createAdminClient() as any;

  const { data: account } = await admin
    .from('accounts')
    .select('full_name, role, status')
    .eq('email', user.email)
    .single();

  const { data: projects } = await admin
    .from('projects')
    .select('id, name, type, status, public_key, created_at')
    .eq('account_id', user.id)
    .order('created_at', { ascending: false });

  const { data: payoutReceiver } = await admin
    .from('fund_receivers')
    .select('id, kind')
    .eq('account_id', user.id)
    .eq('kind', 'payout')
    .single();

  // Compter les paiements en attente de confirmation
  const { data: receivers } = await admin
    .from('fund_receivers')
    .select('id')
    .eq('account_id', user.id);

  const receiverIds = (receivers || []).map((r: any) => r.id);
  let pendingCount = 0;
  if (receiverIds.length > 0) {
    const { count } = await admin
      .from('payment_requests')
      .select('*', { count: 'exact', head: true })
      .in('receiver_id', receiverIds)
      .in('status', ['paid_pending_verif', 'verifying', 'pending_manual']);
    pendingCount = count || 0;
  }

  return (
    <div className="container-page py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-etorf-neutral-900">
          Bonjour, {account?.full_name || 'Utilisateur'} 👋
        </h1>
        <p className="text-etorf-neutral-500 mt-1">
          Rôle : <span className="font-medium capitalize">{account?.role}</span> — 
          Statut du compte : <span className="font-medium">{account?.status === 'pending' ? 'En attente de validation' : 'Actif'}</span>
        </p>
      </div>

      {account?.status === 'pending' && (
        <div className="alert-warning mb-8">
          Votre compte est en cours de vérification par un administrateur.
        </div>
      )}

      {/* Bloc paiements en attente */}
      {pendingCount > 0 && (
        <div className="card p-6 mb-6 border-l-4 border-l-etorf-accent bg-etorf-accent/5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-etorf-neutral-900">
                📥 {pendingCount} paiement{pendingCount > 1 ? 's' : ''} à confirmer
              </h2>
              <p className="text-sm text-etorf-neutral-600 mt-1">
                Confirmez manuellement les paiements en attente.
              </p>
            </div>
            <Link href="/receveur" className="btn-accent text-sm">
              Confirmer
            </Link>
          </div>
        </div>
      )}

      {/* Bloc payout */}
      {payoutReceiver && (
        <div className="card p-6 mb-6 border-l-4 border-l-etorf-primary">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-etorf-neutral-900">
                🏢 Campagnes de rémunération
              </h2>
              <p className="text-sm text-etorf-neutral-600 mt-1">
                Créez et gérez vos campagnes payout
              </p>
            </div>
            <Link href="/dashboard/payout" className="btn-primary text-sm">
              Gérer
            </Link>
          </div>
        </div>
      )}

      {/* Mes projets */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold text-etorf-neutral-800">Mes projets</h2>
        <Link href="/projects/new" className="btn-primary">
          + Nouveau projet
        </Link>
      </div>

      {!projects || projects.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-5xl mb-4">📦</div>
          <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
            Aucun projet pour le moment
          </h3>
          <Link href="/projects/new" className="btn-primary mt-4 inline-flex">
            Créer mon premier projet
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project: any) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}/offers`}
              className="card-hover p-6 block"
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="font-semibold text-etorf-neutral-900">
                  {project.name}
                </h3>
                <span className={`badge ${
                  project.status === 'active' ? 'badge-success' : 
                  project.status === 'pending_review' ? 'badge-warning' : 'badge-neutral'
                }`}>
                  {project.status === 'active' ? 'Actif' : 
                   project.status === 'pending_review' ? 'En attente' : 'Suspendu'}
                </span>
              </div>
              <p className="text-sm text-etorf-neutral-500 mb-4 capitalize">
                Type : {project.type}
              </p>
              <div className="text-xs text-etorf-neutral-400 font-mono bg-etorf-neutral-100 rounded p-2 truncate">
                {project.public_key}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
      }
