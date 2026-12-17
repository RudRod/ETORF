import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import BillingConfirmButton from './BillingConfirmButton';

export default async function AdminBillingPage() {
  const supabase = createAdminClient() as any;

  // 1. Récupérer le receiver système ETORF
  const { data: sysReceiver } = await supabase
    .from('fund_receivers')
    .select('id, display_name, public_key')
    .eq('kind', 'etorf_system')
    .single();

  // 2. Revenus par type de licence (agrégé)
  const { data: revenueByKind } = await supabase
    .from('licenses')
    .select('kind, amount')
    .eq('status', 'paid');

  const revenueByKindAgg = {
    key_initial: 0,
    key_tier_upgrade: 0,
    license_monthly: 0,
    license_yearly: 0,
    marketplace_seller_inscription: 0,
    freelance_opening: 0,
  };

  for (const row of revenueByKind || []) {
    if (revenueByKindAgg.hasOwnProperty(row.kind)) {
      (revenueByKindAgg as any)[row.kind] += Number(row.amount || 0);
    }
  }

  const totalRevenue = Object.values(revenueByKindAgg).reduce(
    (sum, val) => sum + val,
    0
  );

  // 3. Licences en attente de paiement
  const { data: pendingLicenses } = await supabase
    .from('licenses')
    .select(
      `id, kind, entity_kind, tier, amount, currency, status,
       payment_reference, created_at, paid_at,
       fund_receivers(id, display_name, accounts(email))`
    )
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(50);

  // 4. Licences récentes payées
  const { data: recentPaid } = await supabase
    .from('licenses')
    .select(
      `id, kind, entity_kind, tier, amount, currency, paid_at, payment_reference,
       fund_receivers(id, display_name, accounts(email))`
    )
    .eq('status', 'paid')
    .order('paid_at', { ascending: false })
    .limit(20);

  return (
    <div className="container-page py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-etorf-neutral-900">
          💰 Facturation ETORF
        </h1>
        <p className="text-etorf-neutral-500 mt-1">
          Vue des revenus internes et des licences
        </p>
      </div>

      {/* ================================================================ */}
      {/* REVENUS PAR TYPE */}
      {/* ================================================================ */}
      <div className="card p-6 mb-8 bg-etorf-primary/5 border-etorf-primary/30">
        <div className="flex justify-between items-center mb-4">
          <div>
            <p className="text-sm text-etorf-neutral-600">
              Chiffre d'affaires total
            </p>
            <p className="text-4xl font-bold text-etorf-primary mt-1">
              {totalRevenue.toLocaleString()} FCFA
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-6">
          <RevenueCard
            label="Clés initiales"
            amount={revenueByKindAgg.key_initial}
            icon="🔑"
          />
          <RevenueCard
            label="Compléments de palier"
            amount={revenueByKindAgg.key_tier_upgrade}
            icon="📈"
          />
          <RevenueCard
            label="Licences mensuelles"
            amount={revenueByKindAgg.license_monthly}
            icon="📅"
          />
          <RevenueCard
            label="Licences annuelles"
            amount={revenueByKindAgg.license_yearly}
            icon="📆"
          />
          <RevenueCard
            label="Inscriptions vendeurs"
            amount={revenueByKindAgg.marketplace_seller_inscription}
            icon="🧑‍💼"
          />
          <RevenueCard
            label="Ouvertures freelance"
            amount={revenueByKindAgg.freelance_opening}
            icon="🏪"
          />
        </div>
      </div>

      {/* ================================================================ */}
      {/* LICENCES EN ATTENTE */}
      {/* ================================================================ */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-etorf-neutral-900 mb-4">
          ⏳ Licences en attente ({pendingLicenses?.length || 0})
        </h2>
        {!pendingLicenses || pendingLicenses.length === 0 ? (
          <div className="card p-8 text-center text-etorf-neutral-500">
            Aucune licence en attente
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-etorf-neutral-100 text-etorf-neutral-700">
                  <tr>
                    <th className="text-left px-4 py-3">Receiver</th>
                    <th className="text-left px-4 py-3">Type</th>
                    <th className="text-center px-4 py-3">Palier</th>
                    <th className="text-right px-4 py-3">Montant</th>
                    <th className="text-left px-4 py-3">Créé le</th>
                    <th className="text-right px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-etorf-neutral-200">
                  {pendingLicenses.map((lic: any) => (
                    <tr key={lic.id} className="hover:bg-etorf-neutral-50">
                      <td className="px-4 py-3">
                        <p className="font-medium">
                          {lic.fund_receivers?.display_name}
                        </p>
                        <p className="text-xs text-etorf-neutral-500">
                          {lic.fund_receivers?.accounts?.email}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="badge badge-neutral text-xs">
                          {licenseKindLabel(lic.kind)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">P{lic.tier}</td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {Number(lic.amount).toLocaleString()} {lic.currency}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {new Date(lic.created_at).toLocaleDateString('fr-FR')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <BillingConfirmButton licenseId={lic.id} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ================================================================ */}
      {/* LICENCES RÉCENTES PAYÉES */}
      {/* ================================================================ */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-etorf-neutral-900 mb-4">
          ✅ Dernières licences payées
        </h2>
        {!recentPaid || recentPaid.length === 0 ? (
          <div className="card p-8 text-center text-etorf-neutral-500">
            Aucune licence payée
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-etorf-neutral-100 text-etorf-neutral-700">
                  <tr>
                    <th className="text-left px-4 py-3">Receiver</th>
                    <th className="text-left px-4 py-3">Type</th>
                    <th className="text-center px-4 py-3">Palier</th>
                    <th className="text-right px-4 py-3">Montant</th>
                    <th className="text-left px-4 py-3">Payé le</th>
                    <th className="text-left px-4 py-3">Référence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-etorf-neutral-200">
                  {recentPaid.map((lic: any) => (
                    <tr key={lic.id} className="hover:bg-etorf-neutral-50">
                      <td className="px-4 py-3">
                        <p className="font-medium">
                          {lic.fund_receivers?.display_name}
                        </p>
                        <p className="text-xs text-etorf-neutral-500">
                          {lic.fund_receivers?.accounts?.email}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="badge badge-success text-xs">
                          {licenseKindLabel(lic.kind)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">P{lic.tier}</td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {Number(lic.amount).toLocaleString()} {lic.currency}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {lic.paid_at
                          ? new Date(lic.paid_at).toLocaleDateString('fr-FR')
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono">
                        {lic.payment_reference || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Lien vers le receiver système */}
      {sysReceiver && (
        <div className="card p-6 border-l-4 border-l-etorf-primary">
          <h3 className="font-semibold text-etorf-neutral-900 mb-2">
            Receiver système ETORF
          </h3>
          <p className="text-sm text-etorf-neutral-600">
            Les paiements ETORF → ETORF passent par ce receiver interne.
          </p>
          <div className="mt-3 text-xs">
            <span className="text-etorf-neutral-500">Clé publique : </span>
            <code className="bg-etorf-neutral-100 px-2 py-1 rounded font-mono">
              {sysReceiver.public_key}
            </code>
          </div>
          <Link
            href={`/admin/transactions?receiver_id=${sysReceiver.id}`}
            className="btn-secondary text-sm mt-4 inline-flex"
          >
            Voir les transactions ETORF →
          </Link>
        </div>
      )}
    </div>
  );
}

function RevenueCard({
  label,
  amount,
  icon,
}: {
  label: string;
  amount: number;
  icon: string;
}) {
  return (
    <div className="bg-white rounded-lg border border-etorf-neutral-200 p-4">
      <div className="flex justify-between items-start mb-1">
        <span className="text-lg">{icon}</span>
      </div>
      <p className="text-lg font-bold text-etorf-neutral-900">
        {amount.toLocaleString()}
      </p>
      <p className="text-xs text-etorf-neutral-500 mt-1">{label}</p>
    </div>
  );
}

function licenseKindLabel(kind: string): string {
  switch (kind) {
    case 'key_initial':
      return 'Clé initiale';
    case 'key_tier_upgrade':
      return 'Complément palier';
    case 'license_monthly':
      return 'Licence mensuelle';
    case 'license_yearly':
      return 'Licence annuelle';
    case 'marketplace_seller_inscription':
      return 'Inscription vendeur';
    case 'freelance_opening':
      return 'Ouverture freelance';
    default:
      return kind;
  }
                  }
