'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';

type Payment = {
  id: string;
  reference: string;
  amount_expected: number;
  currency: string;
  status: string;
  created_at: string;
  submitted_at: string | null;
  validated_at: string | null;
  client_operator: string | null;
  client_phone: string | null;
  transaction_id: string | null;
  delivery_confirmation_required: boolean;
  delivery_concluded_at: string | null;
  offers: { name: string } | null;
  fund_receivers: { display_name: string } | null;
  receipts: { receipt_number: string } | null;
};

export default function PaymentsClient({
  initialPayments,
}: {
  initialPayments: Payment[];
}) {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    let list = initialPayments;

    if (statusFilter !== 'all') {
      list = list.filter((p) => p.status === statusFilter);
    }

    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.reference.toLowerCase().includes(q) ||
          (p.offers?.name || '').toLowerCase().includes(q) ||
          (p.client_phone || '').toLowerCase().includes(q) ||
          (p.transaction_id || '').toLowerCase().includes(q)
      );
    }

    return list;
  }, [initialPayments, statusFilter, search]);

  const stats = useMemo(() => {
    return {
      total: initialPayments.length,
      validated: initialPayments.filter((p) => p.status === 'validated').length,
      pending: initialPayments.filter((p) =>
        ['awaiting_payment', 'paid_pending_verif', 'verifying', 'pending_manual'].includes(p.status)
      ).length,
      rejected: initialPayments.filter((p) => p.status === 'rejected').length,
    };
  }, [initialPayments]);

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">Total</p>
          <p className="text-2xl font-bold">{stats.total}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">Validés</p>
          <p className="text-2xl font-bold text-green-600">{stats.validated}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">En cours</p>
          <p className="text-2xl font-bold text-amber-600">{stats.pending}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-etorf-neutral-500">Rejetés</p>
          <p className="text-2xl font-bold text-red-600">{stats.rejected}</p>
        </div>
      </div>

      {/* Filtres + recherche */}
      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <input
              type="text"
              className="input"
              placeholder="🔍 Rechercher par référence, offre, téléphone, ID transaction..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="input sm:max-w-[200px]"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Tous les statuts</option>
            <option value="awaiting_payment">En attente de paiement</option>
            <option value="paid_pending_verif">Paiement soumis</option>
            <option value="verifying">Vérification</option>
            <option value="validated">Validés</option>
            <option value="pending_manual">Confirmation manuelle</option>
            <option value="rejected">Rejetés</option>
            <option value="expired">Expirés</option>
            <option value="disputed">En litige</option>
            <option value="closed">Clôturés</option>
          </select>
        </div>
      </div>

      {/* Liste */}
      {filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-5xl mb-4">📭</div>
          <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
            Aucun paiement
          </h3>
          <p className="text-etorf-neutral-500">
            {initialPayments.length === 0
              ? "Vous n'avez encore reçu aucun paiement."
              : 'Aucun paiement ne correspond à vos filtres.'}
          </p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-etorf-neutral-100 text-etorf-neutral-700">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Référence</th>
                  <th className="text-left px-4 py-3 font-semibold">Offre</th>
                  <th className="text-right px-4 py-3 font-semibold">Montant</th>
                  <th className="text-center px-4 py-3 font-semibold">Statut</th>
                  <th className="text-left px-4 py-3 font-semibold hidden md:table-cell">Date</th>
                  <th className="text-right px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-etorf-neutral-200">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-etorf-neutral-50">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs">{p.reference}</p>
                      {p.client_phone && (
                        <p className="text-xs text-etorf-neutral-500">
                          {p.client_phone}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{p.offers?.name || '—'}</p>
                      <p className="text-xs text-etorf-neutral-500">
                        {p.fund_receivers?.display_name || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {Number(p.amount_expected).toLocaleString()} {p.currency}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`badge text-xs ${statusColor(p.status)}`}>
                        {statusLabel(p.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-etorf-neutral-500 hidden md:table-cell">
                      {new Date(p.created_at).toLocaleString('fr-FR')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/t/${p.reference}`}
                        className="text-xs text-etorf-primary hover:underline"
                      >
                        Détails →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function statusLabel(status: string): string {
  switch (status) {
    case 'awaiting_payment': return '⏳ Attente';
    case 'paid_pending_verif': return '🔍 Soumis';
    case 'verifying': return '🔍 Vérif.';
    case 'validated': return '✅ Validé';
    case 'pending_manual': return '👆 Manuel';
    case 'rejected': return '❌ Rejeté';
    case 'expired': return '⌛ Expiré';
    case 'disputed': return '⚖️ Litige';
    case 'closed': return '📁 Clos';
    default: return status;
  }
}

function statusColor(status: string): string {
  switch (status) {
    case 'validated': return 'badge-success';
    case 'rejected': return 'badge-danger';
    case 'disputed': return 'badge-danger';
    case 'awaiting_payment':
    case 'paid_pending_verif':
    case 'verifying':
    case 'pending_manual':
      return 'badge-warning';
    default: return 'badge-neutral';
  }
}
