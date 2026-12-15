'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

type TimelineStep = {
  step: string;
  actor: string;
  message?: string;
  created_at: string;
};

type Transaction = {
  type: 'payment' | 'payout';
  reference: string;
  status: string;
  amount: number;
  currency: string;
  created_at: string;
  validated_at?: string;
  receipt_number?: string;
  offer_name?: string;
  receiver_name?: string;
  timeline: TimelineStep[];
};

export default function PublicTransactionPage() {
  const params = useParams();
  const ref = params.ref as string;

  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/t/${ref}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Transaction introuvable');
        setTransaction(data.data.transaction);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [ref]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-etorf-neutral-500">Chargement de la transaction...</p>
      </div>
    );
  }

  if (error || !transaction) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-md w-full card p-8 text-center">
          <div className="text-5xl mb-4">❓</div>
          <h1 className="text-xl font-bold text-etorf-neutral-900 mb-2">
            Transaction introuvable
          </h1>
          <p className="text-etorf-neutral-600">{error || 'Référence invalide'}</p>
          <Link href="/" className="btn-primary mt-6 inline-flex">
            Retour à l'accueil
          </Link>
        </div>
      </div>
    );
  }

  const statusLabels: Record<string, { label: string; color: string; icon: string }> = {
    awaiting_payment: { label: 'En attente de paiement', color: 'badge-warning', icon: '⏳' },
    paid_pending_verif: { label: 'Paiement en vérification', color: 'badge-warning', icon: '🔍' },
    verifying: { label: 'Vérification en cours', color: 'badge-warning', icon: '🔍' },
    validated: { label: 'Paiement validé', color: 'badge-success', icon: '✅' },
    pending_manual: { label: 'Attente de confirmation manuelle', color: 'badge-warning', icon: '👆' },
    rejected: { label: 'Rejeté', color: 'badge-danger', icon: '❌' },
    expired: { label: 'Expiré', color: 'badge-neutral', icon: '⌛' },
    disputed: { label: 'Litige en cours', color: 'badge-danger', icon: '⚖️' },
    closed: { label: 'Clôturé', color: 'badge-neutral', icon: '📁' },
  };

  const currentStatus = statusLabels[transaction.status] || {
    label: transaction.status,
    color: 'badge-neutral',
    icon: '•',
  };

  return (
    <div className="min-h-screen bg-etorf-neutral-50 py-10 px-4">
      <div className="max-w-lg mx-auto">
        <div className="text-center mb-6">
          <Link href="/" className="text-2xl font-bold text-etorf-primary">
            ETORF
          </Link>
        </div>

        {/* En-tête */}
        <div className="card p-6 mb-4">
          <div className="flex justify-between items-start mb-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-etorf-neutral-500">
                Référence
              </p>
              <p className="text-2xl font-mono font-bold text-etorf-neutral-900">
                {transaction.reference}
              </p>
            </div>
            <span className={`${currentStatus.color} text-sm px-3 py-1`}>
              {currentStatus.icon} {currentStatus.label}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-etorf-neutral-500">Montant</p>
              <p className="font-semibold text-etorf-neutral-900">
                {transaction.amount.toLocaleString()} {transaction.currency}
              </p>
            </div>
            <div>
              <p className="text-etorf-neutral-500">Créé le</p>
              <p className="font-semibold text-etorf-neutral-900">
                {new Date(transaction.created_at).toLocaleString('fr-FR')}
              </p>
            </div>
            {transaction.offer_name && (
              <div className="col-span-2">
                <p className="text-etorf-neutral-500">Offre</p>
                <p className="font-semibold text-etorf-neutral-900">
                  {transaction.offer_name}
                </p>
              </div>
            )}
            {transaction.receiver_name && (
              <div className="col-span-2">
                <p className="text-etorf-neutral-500">Receveur</p>
                <p className="font-semibold text-etorf-neutral-900">
                  {transaction.receiver_name}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Reçu QR */}
        {transaction.receipt_number && (
          <div className="card p-6 mb-4 bg-etorf-primary/5 border-etorf-primary/20">
            <p className="text-xs uppercase tracking-wider text-etorf-primary font-semibold mb-1">
              Reçu certifié
            </p>
            <p className="text-lg font-mono font-bold text-etorf-neutral-900">
              {transaction.receipt_number}
            </p>
            <Link
              href={`/r/${transaction.receipt_number}`}
              className="text-sm text-etorf-primary hover:underline mt-2 inline-block"
            >
              Voir le reçu →
            </Link>
          </div>
        )}

        {/* Timeline */}
        <div className="card p-6">
          <h2 className="font-semibold text-etorf-neutral-900 mb-4">
            Historique
          </h2>
          <ol className="space-y-4">
            {transaction.timeline.map((step, i) => (
              <li key={i} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className="w-2 h-2 rounded-full bg-etorf-primary mt-2"></div>
                  {i < transaction.timeline.length - 1 && (
                    <div className="w-0.5 h-full bg-etorf-neutral-200 my-1"></div>
                  )}
                </div>
                <div className="pb-2">
                  <p className="text-sm font-medium text-etorf-neutral-900">
                    {step.message || step.step}
                  </p>
                  <p className="text-xs text-etorf-neutral-500">
                    {new Date(step.created_at).toLocaleString('fr-FR')} ·{' '}
                    <span className="capitalize">{step.actor}</span>
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <p className="text-center text-xs text-etorf-neutral-400 mt-6">
          © 2026 ETORF, filiale de Nour Enterprises BJ
        </p>
      </div>
    </div>
  );
}
