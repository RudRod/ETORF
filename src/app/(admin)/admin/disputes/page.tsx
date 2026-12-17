import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';

export default async function AdminDisputesPage({
  searchParams,
}: {
  searchParams: { status?: string; case_type?: string };
}) {
  const supabase = createAdminClient() as any;

  const statusFilter = searchParams.status || 'all';
  const caseTypeFilter = searchParams.case_type || 'all';

  // 1. Construction de la requête avec filtres
  let query = supabase
    .from('disputes')
    .select(
      `id, case_type, status, opened_by, opened_at, escalated_at, escalated_reason,
       receiver_deadline_at, complaint_eligible_at, assigned_admin,
       payment_requests(id, reference, amount_expected, currency, status),
       fund_receivers(id, display_name, tier),
       payout_recipients(id, full_name, phone)`
    )
    .order('opened_at', { ascending: false })
    .limit(100);

  if (statusFilter === 'open') {
    query = query.not('status', 'in', '(resolved,closed)');
  } else if (statusFilter === 'resolved') {
    query = query.in('status', ['resolved', 'closed']);
  } else if (statusFilter === 'awaiting_admin') {
    query = query.eq('status', 'awaiting_admin');
  }

  if (caseTypeFilter !== 'all') {
    query = query.eq('case_type', caseTypeFilter);
  }

  const { data: disputes } = await query;
  const list = disputes || [];

  // 2. Stats globales
  const { data: allDisputes } = await supabase
    .from('disputes')
    .select('status, case_type');

  const stats = {
    total: (allDisputes || []).length,
    open: (allDisputes || []).filter(
      (d: any) => !['resolved', 'closed'].includes(d.status)
    ).length,
    awaiting_admin: (allDisputes || []).filter(
      (d: any) => d.status === 'awaiting_admin'
    ).length,
    resolved: (allDisputes || []).filter(
      (d: any) => ['resolved', 'closed'].includes(d.status)
    ).length,
  };

  return (
    <div className="container-page py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-etorf-neutral-900">
          ⚖️ Gestion des litiges
        </h1>
        <p className="text-etorf-neutral-500 mt-1">
          {stats.open} litige{stats.open > 1 ? 's' : ''} ouvert
          {stats.open > 1 ? 's' : ''} sur {stats.total} au total
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4 mb-8">
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">Total</p>
          <p className="text-2xl font-bold">{stats.total}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">Ouverts</p>
          <p className="text-2xl font-bold text-amber-600">{stats.open}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">Attente admin</p>
          <p className="text-2xl font-bold text-red-600">{stats.awaiting_admin}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">Résolus</p>
          <p className="text-2xl font-bold text-green-600">{stats.resolved}</p>
        </div>
      </div>

      {/* Filtres */}
      <div className="card p-4 mb-6">
        <div className="flex flex-wrap gap-2">
          <FilterLink
            label="Tous"
            href="/admin/disputes"
            active={statusFilter === 'all' && caseTypeFilter === 'all'}
          />
          <FilterLink
            label="Ouverts"
            href="/admin/disputes?status=open"
            active={statusFilter === 'open'}
          />
          <FilterLink
            label="Attente admin"
            href="/admin/disputes?status=awaiting_admin"
            active={statusFilter === 'awaiting_admin'}
          />
          <FilterLink
            label="Résolus"
            href="/admin/disputes?status=resolved"
            active={statusFilter === 'resolved'}
          />
          <span className="border-l border-etorf-neutral-300 mx-1"></span>
          <FilterLink
            label="Cas A"
            href="/admin/disputes?case_type=case_a_payment_not_validated"
            active={caseTypeFilter === 'case_a_payment_not_validated'}
          />
          <FilterLink
            label="Cas B"
            href="/admin/disputes?case_type=case_b_paid_nothing_received"
            active={caseTypeFilter === 'case_b_paid_nothing_received'}
          />
          <FilterLink
            label="Payout Cas A"
            href="/admin/disputes?case_type=payout_case_a"
            active={caseTypeFilter === 'payout_case_a'}
          />
        </div>
      </div>

      {/* Liste */}
      {list.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-5xl mb-4">✅</div>
          <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
            Aucun litige
          </h3>
          <p className="text-etorf-neutral-500">
            Aucun litige ne correspond aux filtres sélectionnés.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((d: any) => {
            const isOverdue =
              d.receiver_deadline_at &&
              new Date(d.receiver_deadline_at) < new Date() &&
              !['resolved', 'closed'].includes(d.status);

            return (
              <Link
                key={d.id}
                href={`/admin/disputes/${d.id}`}
                className={`card-hover p-5 block border-l-4 ${
                  d.status === 'awaiting_admin'
                    ? 'border-l-red-500 bg-red-50'
                    : isOverdue
                    ? 'border-l-amber-500 bg-amber-50'
                    : d.status === 'resolved'
                    ? 'border-l-green-500'
                    : 'border-l-etorf-primary'
                }`}
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-semibold uppercase text-etorf-neutral-500">
                        {caseTypeLabel(d.case_type)}
                      </span>
                      <span className={`badge text-xs ${statusColor(d.status)}`}>
                        {statusLabel(d.status)}
                      </span>
                      {isOverdue && (
                        <span className="badge badge-danger text-xs">
                          ⏰ En retard
                        </span>
                      )}
                    </div>
                    <p className="font-semibold text-etorf-neutral-900">
                      {d.payment_requests?.reference || 'Sans référence'}
                      {d.payment_requests?.amount_expected && (
                        <span className="ml-2 text-sm font-normal text-etorf-neutral-600">
                          · {Number(d.payment_requests.amount_expected).toLocaleString()}{' '}
                          {d.payment_requests.currency}
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-etorf-neutral-600 mt-1">
                      {d.fund_receivers?.display_name}
                      {d.payout_recipients?.full_name && (
                        <span> → {d.payout_recipients.full_name}</span>
                      )}
                    </p>
                    {d.escalated_reason && (
                      <p className="text-xs text-etorf-neutral-500 mt-1 italic">
                        Raison escalade : {d.escalated_reason}
                      </p>
                    )}
                  </div>
                  <div className="text-right text-xs text-etorf-neutral-500">
                    <p>Ouvert le</p>
                    <p>{new Date(d.opened_at).toLocaleString('fr-FR')}</p>
                    {d.receiver_deadline_at && !['resolved', 'closed'].includes(d.status) && (
                      <>
                        <p className="mt-2">Deadline</p>
                        <p className={isOverdue ? 'text-red-600 font-semibold' : ''}>
                          {new Date(d.receiver_deadline_at).toLocaleString('fr-FR')}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

// =====================================================================
// Helpers
// =====================================================================

function FilterLink({
  label,
  href,
  active,
}: {
  label: string;
  href: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
        active
          ? 'bg-etorf-primary text-white'
          : 'bg-etorf-neutral-100 text-etorf-neutral-700 hover:bg-etorf-neutral-200'
      }`}
    >
      {label}
    </Link>
  );
}

function caseTypeLabel(type: string): string {
  switch (type) {
    case 'case_a_payment_not_validated':
      return 'Cas A — Paiement non validé';
    case 'case_b_paid_nothing_received':
      return 'Cas B — Payé sans réception';
    case 'case_c_suspension':
      return 'Cas C — Suspension';
    case 'payout_case_a':
      return 'Payout Cas A';
    default:
      return type;
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case 'opened':
      return 'Ouvert';
    case 'agent_analyzing':
      return 'Analyse IA';
    case 'awaiting_receiver':
      return 'Attente receveur';
    case 'awaiting_admin':
      return 'Attente admin';
    case 'resolved':
      return 'Résolu';
    case 'closed':
      return 'Clos';
    case 'escalated_no_contact':
      return 'Escaladé';
    default:
      return status;
  }
}

function statusColor(status: string): string {
  switch (status) {
    case 'resolved':
    case 'closed':
      return 'badge-success';
    case 'awaiting_admin':
    case 'escalated_no_contact':
      return 'badge-danger';
    case 'awaiting_receiver':
    case 'agent_analyzing':
      return 'badge-warning';
    default:
      return 'badge-neutral';
  }
                }
