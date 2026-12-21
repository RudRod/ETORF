import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export default async function ProjectDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient() as any;

  // Vérifier la propriété
  const { data: project } = await admin
    .from('projects')
    .select('id, name, type, status, site_url, description, public_key, created_at, approved_at')
    .eq('id', params.id)
    .single();

  if (!project || project.account_id !== user.id) {
    // Note : la colonne account_id n'est pas dans le select, on la récupère
    const { data: check } = await admin
      .from('projects')
      .select('account_id')
      .eq('id', params.id)
      .single();

    if (!check || check.account_id !== user.id) {
      notFound();
    }
  }

  // Récupérer le receiver associé
  const { data: receiver } = await admin
    .from('fund_receivers')
    .select('id, display_name, status, public_key, tier, license_paid_until, daily_volume_cap')
    .eq('project_id', params.id)
    .single();

  // Stats du projet
  let stats = { total: 0, validated: 0, pending: 0, total_amount: 0 };
  if (receiver) {
    const { data: payments } = await admin
      .from('payment_requests')
      .select('status, amount_expected')
      .eq('receiver_id', receiver.id);

    if (payments) {
      stats.total = payments.length;
      stats.validated = payments.filter((p: any) => p.status === 'validated').length;
      stats.pending = payments.filter((p: any) =>
        ['awaiting_payment', 'paid_pending_verif', 'verifying', 'pending_manual'].includes(p.status)
      ).length;
      stats.total_amount = payments
        .filter((p: any) => p.status === 'validated')
        .reduce((sum: number, p: any) => sum + Number(p.amount_expected || 0), 0);
    }
  }

  const statusLabels: Record<string, string> = {
    pending_review: 'En attente de validation',
    active: 'Actif',
    suspended: 'Suspendu',
    closed: 'Fermé',
    rejected: 'Rejeté',
  };

  const statusColors: Record<string, string> = {
    pending_review: 'badge-warning',
    active: 'badge-success',
    suspended: 'badge-danger',
    closed: 'badge-neutral',
    rejected: 'badge-danger',
  };

  return (
    <div className="container-page py-10">
      <Link
        href="/dashboard"
        className="text-sm text-etorf-primary hover:underline mb-4 inline-block"
      >
        ← Retour au tableau de bord
      </Link>

      {/* En-tête projet */}
      <div className="mb-8">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-etorf-neutral-900">
              {project.name}
            </h1>
            <p className="text-etorf-neutral-500 mt-1 capitalize">
              {project.type} · Créé le {new Date(project.created_at).toLocaleDateString('fr-FR')}
            </p>
            {project.description && (
              <p className="text-sm text-etorf-neutral-600 mt-2 max-w-2xl">
                {project.description}
              </p>
            )}
          </div>
          <span className={`badge ${statusColors[project.status] || 'badge-neutral'} text-sm px-3 py-1`}>
            {statusLabels[project.status] || project.status}
          </span>
        </div>
      </div>

      {/* Bandeau si pas encore validé */}
      {project.status === 'pending_review' && (
        <div className="alert-warning mb-6">
          ⚠️ Votre projet est en attente de validation par un administrateur (1 à 5 jours).
          Vous pourrez créer des offres et recevoir des paiements dès qu'il sera actif.
        </div>
      )}

      {/* Stats */}
      {receiver && (
        <div className="grid gap-4 md:grid-cols-4 mb-8">
          <div className="card p-4">
            <p className="text-xs text-etorf-neutral-500">Paiements totaux</p>
            <p className="text-2xl font-bold">{stats.total}</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-etorf-neutral-500">Validés</p>
            <p className="text-2xl font-bold text-green-600">{stats.validated}</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-etorf-neutral-500">En attente</p>
            <p className="text-2xl font-bold text-amber-600">{stats.pending}</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-etorf-neutral-500">Volume validé</p>
            <p className="text-2xl font-bold text-etorf-primary">
              {stats.total_amount.toLocaleString()} F
            </p>
          </div>
        </div>
      )}

      {/* Actions rapides */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mb-8">
        <Link
          href={`/projects/${project.id}/offers`}
          className="card-hover p-6 block"
        >
          <div className="text-3xl mb-2">🛍️</div>
          <h3 className="font-semibold text-etorf-neutral-900 mb-1">
            Catalogue d'offres
          </h3>
          <p className="text-sm text-etorf-neutral-600">
            Créer, modifier, archiver vos offres
          </p>
        </Link>

        <Link
          href={`/projects/${project.id}/reports`}
          className="card-hover p-6 block"
        >
          <div className="text-3xl mb-2">📊</div>
          <h3 className="font-semibold text-etorf-neutral-900 mb-1">
            Rapports PDF
          </h3>
          <p className="text-sm text-etorf-neutral-600">
            Journalier, hebdo, mensuel ou personnalisé
          </p>
        </Link>

        <Link
          href={`/projects/${project.id}/export`}
          className="card-hover p-6 block"
        >
          <div className="text-3xl mb-2">📤</div>
          <h3 className="font-semibold text-etorf-neutral-900 mb-1">
            Export de données
          </h3>
          <p className="text-sm text-etorf-neutral-600">
            CSV ou JSON · purge SMS
          </p>
        </Link>

        <Link
          href={`/projects/${project.id}/settings`}
          className="card-hover p-6 block"
        >
          <div className="text-3xl mb-2">⚙️</div>
          <h3 className="font-semibold text-etorf-neutral-900 mb-1">
            Paramètres
          </h3>
          <p className="text-sm text-etorf-neutral-600">
            Webhook, clés API
          </p>
        </Link>

        <Link
          href={`/payments?project=${project.id}`}
          className="card-hover p-6 block"
        >
          <div className="text-3xl mb-2">💰</div>
          <h3 className="font-semibold text-etorf-neutral-900 mb-1">
            Paiements
          </h3>
          <p className="text-sm text-etorf-neutral-600">
            Historique complet des transactions
          </p>
        </Link>

        {project.type === 'marketplace' && (
          <Link
            href={`/projects/${project.id}/sellers`}
            className="card-hover p-6 block"
          >
            <div className="text-3xl mb-2">🧑‍💼</div>
            <h3 className="font-semibold text-etorf-neutral-900 mb-1">
              Vendeurs
            </h3>
            <p className="text-sm text-etorf-neutral-600">
              Gérer les vendeurs rattachés
            </p>
          </Link>
        )}
      </div>

      {/* Infos clés */}
      <div className="card p-6">
        <h2 className="font-semibold text-etorf-neutral-900 mb-4">
          Informations clés
        </h2>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-etorf-neutral-500">Clé publique</span>
            <code className="font-mono text-xs bg-etorf-neutral-100 px-2 py-1 rounded">
              {project.public_key}
            </code>
          </div>
          {receiver && (
            <>
              <div className="flex justify-between">
                <span className="text-etorf-neutral-500">Palier</span>
                <span className="font-medium">Palier {receiver.tier}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-etorf-neutral-500">Licence</span>
                <span className="font-medium">
                  {receiver.license_paid_until
                    ? `Jusqu'au ${new Date(receiver.license_paid_until).toLocaleDateString('fr-FR')}`
                    : 'Non définie'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-etorf-neutral-500">Plafond journalier</span>
                <span className="font-medium">
                  {Number(receiver.daily_volume_cap).toLocaleString()} FCFA
                </span>
              </div>
            </>
          )}
          {project.site_url && (
            <div className="flex justify-between">
              <span className="text-etorf-neutral-500">Site web</span>
              <a
                href={project.site_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-etorf-primary hover:underline"
              >
                {project.site_url} →
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
