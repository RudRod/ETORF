import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import QueueItemActions from './QueueItemActions';

export default async function AdminQueuePage() {
  const supabase = createAdminClient() as any;

  // Récupérer les items ouverts (triés par priorité DESC, puis deadline)
  const { data: items } = await supabase
    .from('admin_queue')
    .select(
      `id, kind, status, priority, summary, escalation_reason, deadline_at,
       assigned_to, created_at,
       receiver_id, dispute_id, kyc_document_id, license_id,
       fund_receivers(display_name),
       disputes(case_type, status),
       accounts:assigned_to(email, full_name)`
    )
    .in('status', ['open', 'in_progress'])
    .order('priority', { ascending: false })
    .order('deadline_at', { ascending: true, nullsFirst: false })
    .limit(100);

  const list = items || [];

  // Stats
  const stats = {
    total: list.length,
    open: list.filter((i: any) => i.status === 'open').length,
    inProgress: list.filter((i: any) => i.status === 'in_progress').length,
    overdue: list.filter(
      (i: any) => i.deadline_at && new Date(i.deadline_at) < new Date()
    ).length,
  };

  return (
    <div className="container-page py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-etorf-neutral-900">
          📋 File « À traiter »
        </h1>
        <p className="text-etorf-neutral-500 mt-1">
          Tous les dossiers qui attendent une action humaine
        </p>
      </div>

      {/* Stats rapides */}
      <div className="grid gap-4 md:grid-cols-4 mb-8">
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">Total</p>
          <p className="text-2xl font-bold">{stats.total}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">À faire</p>
          <p className="text-2xl font-bold text-amber-600">{stats.open}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">En cours</p>
          <p className="text-2xl font-bold text-blue-600">{stats.inProgress}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">En retard</p>
          <p className="text-2xl font-bold text-red-600">{stats.overdue}</p>
        </div>
      </div>

      {/* Liste */}
      {list.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-5xl mb-4">✅</div>
          <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
            Aucun dossier à traiter
          </h3>
          <p className="text-etorf-neutral-500">
            Tout est à jour. Bravo !
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((item: any) => {
            const isOverdue =
              item.deadline_at && new Date(item.deadline_at) < new Date();
            const priorityColor =
              item.priority >= 8
                ? 'border-red-300 bg-red-50'
                : item.priority >= 5
                ? 'border-amber-300 bg-amber-50'
                : 'border-etorf-neutral-200 bg-white';

            return (
              <div
                key={item.id}
                className={`card p-5 border-l-4 ${priorityColor}`}
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">
                        {kindIcon(item.kind)}
                      </span>
                      <span className="text-xs font-semibold uppercase tracking-wide text-etorf-neutral-500">
                        {kindLabel(item.kind)}
                      </span>
                      <span
                        className={`badge text-xs ${
                          item.priority >= 8
                            ? 'badge-danger'
                            : item.priority >= 5
                            ? 'badge-warning'
                            : 'badge-neutral'
                        }`}
                      >
                        P{item.priority}
                      </span>
                      {isOverdue && (
                        <span className="badge badge-danger text-xs">
                          ⚠️ En retard
                        </span>
                      )}
                    </div>
                    <h3 className="font-semibold text-etorf-neutral-900">
                      {item.summary}
                    </h3>
                    {item.escalation_reason && (
                      <p className="text-sm text-etorf-neutral-600 mt-1">
                        Raison : {item.escalation_reason}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-3 text-xs text-etorf-neutral-500 mt-2">
                      {item.fund_receivers?.display_name && (
                        <span>👤 {item.fund_receivers.display_name}</span>
                      )}
                      {item.deadline_at && (
                        <span className={isOverdue ? 'text-red-600 font-semibold' : ''}>
                          ⏰ Échéance :{' '}
                          {new Date(item.deadline_at).toLocaleString('fr-FR')}
                        </span>
                      )}
                      {item.accounts?.email && (
                        <span>👨‍💼 Assigné à {item.accounts.email}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2 pt-3 border-t border-etorf-neutral-200">
                  {item.dispute_id && (
                    <Link
                      href={`/admin/disputes/${item.dispute_id}`}
                      className="btn-primary text-xs"
                    >
                      Voir le litige
                    </Link>
                  )}
                  {item.kyc_document_id && (
                    <Link
                      href={`/admin/kyc/${item.kyc_document_id}`}
                      className="btn-primary text-xs"
                    >
                      Voir KYC
                    </Link>
                  )}
                  {item.receiver_id && !item.dispute_id && !item.kyc_document_id && (
                    <Link
                      href={`/admin/receivers/${item.receiver_id}`}
                      className="btn-secondary text-xs"
                    >
                      Voir le receiver
                    </Link>
                  )}
                  <QueueItemActions
                    itemId={item.id}
                    currentStatus={item.status}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// =====================================================================
// Helpers visuels
// =====================================================================

function kindIcon(kind: string): string {
  switch (kind) {
    case 'kyc_review':
      return '🆔';
    case 'dispute_escalation':
      return '⚖️';
    case 'suspension_review':
      return '🚫';
    case 'license_tier_upgrade':
      return '📈';
    case 'rccm_check':
      return '📄';
    default:
      return '📋';
  }
}

function kindLabel(kind: string): string {
  switch (kind) {
    case 'kyc_review':
      return 'KYC';
    case 'dispute_escalation':
      return 'Litige';
    case 'suspension_review':
      return 'Suspension';
    case 'license_tier_upgrade':
      return 'Palier';
    case 'rccm_check':
      return 'RCCM';
    default:
      return kind;
  }
                  }
