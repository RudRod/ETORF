import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import LicenseActions from './LicenseActions';

export default async function AdminLicensesPage() {
  const supabase = createAdminClient() as any;

  // 1. Récupérer tous les fund_receivers avec leurs infos de licence
  const { data: receivers } = await supabase
    .from('fund_receivers')
    .select(
      `id, kind, status, display_name, tier, license_paid_until,
       daily_volume_cap, rccm_number, rccm_deadline,
       accounts(email, full_name),
       projects(name, type),
       freelance_sellers(display_name),
       volume_snapshots(
         snapshot_date, validated_volume_30d, current_tier, computed_tier,
         tier_change_pending, rccm_required, daily_cap_hit
       )`
    )
    .not('kind', 'eq', 'etorf_system')
    .order('display_name', { ascending: true })
    .limit(200);

  const list = receivers || [];

  // 2. Filtrer le dernier snapshot par receiver (pour afficher le volume actuel)
  const enriched = list.map((r: any) => {
    const latestSnapshot = (r.volume_snapshots || []).sort(
      (a: any, b: any) =>
        new Date(b.snapshot_date).getTime() - new Date(a.snapshot_date).getTime()
    )[0];
    return {
      ...r,
      latest_snapshot: latestSnapshot || null,
    };
  });

  // 3. Stats globales
  const stats = {
    total: list.length,
    active: list.filter((r: any) => r.status === 'active').length,
    suspended: list.filter((r: any) => r.status === 'suspended').length,
    expired: list.filter(
      (r: any) =>
        r.license_paid_until && new Date(r.license_paid_until) < new Date()
    ).length,
    rccm_required: enriched.filter(
      (r: any) => r.latest_snapshot?.rccm_required
    ).length,
    tier_pending: enriched.filter(
      (r: any) => r.latest_snapshot?.tier_change_pending
    ).length,
  };

  return (
    <div className="container-page py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-etorf-neutral-900">
          📈 Licences et paliers
        </h1>
        <p className="text-etorf-neutral-500 mt-1">
          Vue des receivers actifs et de leur statut de licence
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-6 mb-8">
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">Total</p>
          <p className="text-2xl font-bold">{stats.total}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">Actifs</p>
          <p className="text-2xl font-bold text-green-600">{stats.active}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">Suspendus</p>
          <p className="text-2xl font-bold text-red-600">{stats.suspended}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">Licence expirée</p>
          <p className="text-2xl font-bold text-amber-600">{stats.expired}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">RCCM requis</p>
          <p className="text-2xl font-bold text-amber-600">{stats.rccm_required}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">Palier en attente</p>
          <p className="text-2xl font-bold text-blue-600">{stats.tier_pending}</p>
        </div>
      </div>

      {/* Tableau */}
      {enriched.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-5xl mb-4">📭</div>
          <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
            Aucun receiver
          </h3>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-etorf-neutral-100 text-etorf-neutral-700">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Receiver</th>
                  <th className="text-left px-4 py-3 font-semibold">Type</th>
                  <th className="text-center px-4 py-3 font-semibold">Palier</th>
                  <th className="text-right px-4 py-3 font-semibold">Volume 30j</th>
                  <th className="text-left px-4 py-3 font-semibold">Licence</th>
                  <th className="text-center px-4 py-3 font-semibold">RCCM</th>
                  <th className="text-center px-4 py-3 font-semibold">Statut</th>
                  <th className="text-right px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-etorf-neutral-200">
                {enriched.map((r: any) => {
                  const licenseExpired =
                    r.license_paid_until &&
                    new Date(r.license_paid_until) < new Date();
                  const hasRccm = !!r.rccm_number;
                  const pendingTier =
                    r.latest_snapshot?.tier_change_pending &&
                    r.latest_snapshot.computed_tier > r.tier;

                  return (
                    <tr key={r.id} className="hover:bg-etorf-neutral-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-etorf-neutral-900">
                          {r.display_name}
                        </p>
                        <p className="text-xs text-etorf-neutral-500">
                          {r.accounts?.email}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="badge badge-neutral text-xs capitalize">
                          {r.kind}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`badge ${
                          r.tier === 0 ? 'badge-neutral' :
                          r.tier >= 3 ? 'badge-danger' :
                          'badge-warning'
                        }`}>
                          P{r.tier}
                        </span>
                        {pendingTier && (
                          <span className="block text-xs text-blue-600 mt-1">
                            → P{r.latest_snapshot.computed_tier}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs">
                        {r.latest_snapshot
                          ? `${Number(r.latest_snapshot.validated_volume_30d).toLocaleString()} F`
                          : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {r.license_paid_until ? (
                          <span
                            className={
                              licenseExpired ? 'text-red-600 font-semibold' : ''
                            }
                          >
                            {new Date(r.license_paid_until).toLocaleDateString('fr-FR')}
                            {licenseExpired && ' ⚠️'}
                          </span>
                        ) : (
                          <span className="text-etorf-neutral-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {hasRccm ? (
                          <span className="badge badge-success text-xs">✅</span>
                        ) : r.latest_snapshot?.rccm_required ? (
                          <span className="badge badge-danger text-xs">⚠️ Req.</span>
                        ) : (
                          <span className="text-xs text-etorf-neutral-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`badge text-xs ${
                          r.status === 'active' ? 'badge-success' :
                          r.status === 'suspended' ? 'badge-danger' :
                          'badge-neutral'
                        }`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <LicenseActions
                          receiverId={r.id}
                          currentStatus={r.status}
                          currentLicenseEnd={r.license_paid_until}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
            }
