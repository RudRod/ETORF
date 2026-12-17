import { createAdminClient } from '@/lib/supabase/admin';
import Link from 'next/link';

export default async function AdminDashboardPage() {
  const supabase = createAdminClient() as any;

  // ================================================================
  // Récupération des stats (en parallèle)
  // ================================================================
  const [
    accountsCount,
    projectsCount,
    receiversCount,
    paymentsCount,
    validatedPaymentsCount,
    disputesOpenCount,
    disputesResolvedCount,
    queueOpenCount,
    kycPendingCount,
    licensesCount,
    totalRevenue,
    recentPayments,
    recentDisputes,
  ] = await Promise.all([
    // Comptes
    supabase
      .from('accounts')
      .select('*', { count: 'exact', head: true }),
    // Projets
    supabase
      .from('projects')
      .select('*', { count: 'exact', head: true }),
    // Receivers actifs
    supabase
      .from('fund_receivers')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'active'),
    // Transactions totales
    supabase
      .from('payment_requests')
      .select('*', { count: 'exact', head: true }),
    // Transactions validées
    supabase
      .from('payment_requests')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'validated'),
    // Litiges ouverts
    supabase
      .from('disputes')
      .select('*', { count: 'exact', head: true })
      .not('status', 'in', '(resolved,closed)'),
    // Litiges résolus
    supabase
      .from('disputes')
      .select('*', { count: 'exact', head: true })
      .in('status', ['resolved', 'closed']),
    // File admin ouverte
    supabase
      .from('admin_queue')
      .select('*', { count: 'exact', head: true })
      .in('status', ['open', 'in_progress']),
    // KYC en attente
    supabase
      .from('kyc_documents')
      .select('*', { count: 'exact', head: true })
      .eq('review_status', 'pending'),
    // Licences payées
    supabase
      .from('licenses')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'paid'),
    // Revenus totaux (licences payées)
    supabase
      .from('licenses')
      .select('amount')
      .eq('status', 'paid'),
    // Derniers paiements
    supabase
      .from('payment_requests')
      .select(
        `id, reference, amount_expected, currency, status, created_at,
         fund_receivers(display_name)`
      )
      .order('created_at', { ascending: false })
      .limit(5),
    // Derniers litiges
    supabase
      .from('disputes')
      .select(
        `id, case_type, status, opened_at,
         payment_requests(reference),
         fund_receivers(display_name)`
      )
      .order('opened_at', { ascending: false })
      .limit(5),
  ]);

  // Calcul du revenu total
  const revenueTotal = (totalRevenue?.data || []).reduce(
    (sum: number, row: any) => sum + Number(row.amount || 0),
    0
  );

  return (
    <div className="container-page py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-etorf-neutral-900">
          Tableau de bord ETORF
        </h1>
        <p className="text-etorf-neutral-500 mt-1">
          Vue d'ensemble de la plateforme
        </p>
      </div>

      {/* ================================================================ */}
      {/* CARTES PRINCIPALES */}
      {/* ================================================================ */}
      <div className="grid gap-4 md:grid-cols-4 mb-8">
        <StatCard
          icon="👥"
          label="Comptes"
          value={accountsCount.count || 0}
          href="/admin/accounts"
        />
        <StatCard
          icon="📦"
          label="Projets"
          value={projectsCount.count || 0}
          href="/admin/projects"
        />
        <StatCard
          icon="💰"
          label="Transactions"
          value={paymentsCount.count || 0}
          sublabel={`${validatedPaymentsCount.count || 0} validées`}
          href="/admin/transactions"
        />
        <StatCard
          icon="🏪"
          label="Receivers actifs"
          value={receiversCount.count || 0}
          href="/admin/receivers"
        />
      </div>

      {/* ================================================================ */}
      {/* ALERTES À TRAITER */}
      {/* ================================================================ */}
      <div className="grid gap-4 md:grid-cols-3 mb-8">
        <AlertCard
          icon="⚖️"
          label="Litiges ouverts"
          value={disputesOpenCount.count || 0}
          total={disputesOpenCount.count + disputesResolvedCount.count}
          href="/admin/disputes"
          color={disputesOpenCount.count > 0 ? 'danger' : 'neutral'}
        />
        <AlertCard
          icon="📋"
          label="File à traiter"
          value={queueOpenCount.count || 0}
          href="/admin/queue"
          color={queueOpenCount.count > 0 ? 'warning' : 'neutral'}
        />
        <AlertCard
          icon="🆔"
          label="KYC en attente"
          value={kycPendingCount.count || 0}
          href="/admin/kyc"
          color={kycPendingCount.count > 0 ? 'warning' : 'neutral'}
        />
      </div>

      {/* ================================================================ */}
      {/* REVENUS */}
      {/* ================================================================ */}
      <div className="card p-6 mb-8 bg-etorf-primary/5 border-etorf-primary/30">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-sm text-etorf-neutral-600">
              Chiffre d'affaires ETORF (licences payées)
            </p>
            <p className="text-3xl font-bold text-etorf-primary mt-1">
              {revenueTotal.toLocaleString()} FCFA
            </p>
            <p className="text-xs text-etorf-neutral-500 mt-1">
              Sur {licensesCount.count || 0} licences payées
            </p>
          </div>
          <Link href="/admin/billing" className="btn-primary text-sm">
            Voir la facturation →
          </Link>
        </div>
      </div>

      {/* ================================================================ */}
      {/* ACTIVITÉ RÉCENTE */}
      {/* ================================================================ */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Derniers paiements */}
        <div className="card p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-semibold text-etorf-neutral-900">
              Derniers paiements
            </h2>
            <Link href="/admin/transactions" className="text-xs text-etorf-primary hover:underline">
              Tout voir →
            </Link>
          </div>
          {!recentPayments.data || recentPayments.data.length === 0 ? (
            <p className="text-sm text-etorf-neutral-500">Aucun paiement</p>
          ) : (
            <ul className="space-y-3">
              {recentPayments.data.map((p: any) => (
                <li key={p.id} className="flex justify-between items-center text-sm">
                  <div>
                    <p className="font-mono text-xs text-etorf-neutral-700">
                      {p.reference}
                    </p>
                    <p className="text-xs text-etorf-neutral-500">
                      {p.fund_receivers?.display_name}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-etorf-neutral-900">
                      {Number(p.amount_expected).toLocaleString()} {p.currency}
                    </p>
                    <span className={`badge text-xs ${
                      p.status === 'validated' ? 'badge-success' :
                      p.status === 'rejected' ? 'badge-danger' :
                      'badge-warning'
                    }`}>
                      {p.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Derniers litiges */}
        <div className="card p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-semibold text-etorf-neutral-900">
              Derniers litiges
            </h2>
            <Link href="/admin/disputes" className="text-xs text-etorf-primary hover:underline">
              Tout voir →
            </Link>
          </div>
          {!recentDisputes.data || recentDisputes.data.length === 0 ? (
            <p className="text-sm text-etorf-neutral-500">Aucun litige</p>
          ) : (
            <ul className="space-y-3">
              {recentDisputes.data.map((d: any) => (
                <li key={d.id} className="flex justify-between items-center text-sm">
                  <div>
                    <p className="font-medium text-xs">
                      {d.case_type.replace(/_/g, ' ')}
                    </p>
                    <p className="text-xs text-etorf-neutral-500">
                      {d.payment_requests?.reference} · {d.fund_receivers?.display_name}
                    </p>
                  </div>
                  <span className={`badge text-xs ${
                    d.status === 'resolved' ? 'badge-success' :
                    d.status === 'awaiting_admin' ? 'badge-danger' :
                    'badge-warning'
                  }`}>
                    {d.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

// =====================================================================
// Composants helpers
// =====================================================================

function StatCard({
  icon,
  label,
  value,
  sublabel,
  href,
}: {
  icon: string;
  label: string;
  value: number;
  sublabel?: string;
  href?: string;
}) {
  const content = (
    <div className="card-hover p-5">
      <div className="flex justify-between items-start mb-2">
        <span className="text-2xl">{icon}</span>
      </div>
      <p className="text-2xl font-bold text-etorf-neutral-900">
        {value.toLocaleString()}
      </p>
      <p className="text-xs text-etorf-neutral-500 mt-1">{label}</p>
      {sublabel && (
        <p className="text-xs text-etorf-primary mt-1 font-medium">{sublabel}</p>
      )}
    </div>
  );

  return href ? <Link href={href}>{content}</Link> : content;
}

function AlertCard({
  icon,
  label,
  value,
  total,
  href,
  color,
}: {
  icon: string;
  label: string;
  value: number;
  total?: number;
  href?: string;
  color: 'danger' | 'warning' | 'neutral';
}) {
  const colorClasses = {
    danger: 'border-red-300 bg-red-50 text-red-900',
    warning: 'border-amber-300 bg-amber-50 text-amber-900',
    neutral: 'border-etorf-neutral-200 bg-white text-etorf-neutral-900',
  };

  const content = (
    <div className={`card-hover p-5 border-2 ${colorClasses[color]}`}>
      <div className="flex justify-between items-start mb-2">
        <span className="text-2xl">{icon}</span>
      </div>
      <p className="text-2xl font-bold">{value.toLocaleString()}</p>
      <p className="text-xs mt-1">{label}</p>
      {total !== undefined && total > 0 && (
        <p className="text-xs opacity-70 mt-1">sur {total} au total</p>
      )}
    </div>
  );

  return href ? <Link href={href}>{content}</Link> : content;
    }
