'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Request = {
  id: string;
  reference: string;
  amount_expected: number;
  currency: string;
  validated_at: string;
  delivery_max_time_hours: number;
  delivery_deadline_at: string;
  delivery_concluded_at: string | null;
  delivery_conclusion_type: string | null;
  receiver_delivery_confirmed_at: string | null;
  client_delivery_confirmed_at: string | null;
  client_email: string | null;
  offers: { name: string };
  fund_receivers: { display_name: string };
  delivery_confirmations?: Array<{
    party: 'client' | 'receiver';
    confirmed_at: string;
  }>;
};

export default function ConfirmDeliveryCard({ request }: { request: Request }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const confirmations = request.delivery_confirmations || [];
  const receiverConfirmed = confirmations.some((c) => c.party === 'receiver');
  const clientConfirmed = confirmations.some((c) => c.party === 'client');

  const deadlineDate = new Date(request.delivery_deadline_at);
  const now = new Date();
  const msUntilDeadline = deadlineDate.getTime() - now.getTime();
  const hoursLeft = Math.floor(msUntilDeadline / (60 * 60 * 1000));
  const minutesLeft = Math.floor(
    (msUntilDeadline % (60 * 60 * 1000)) / (60 * 1000)
  );
  const isOverdue = msUntilDeadline < 0;
  const isUrgent = msUntilDeadline > 0 && msUntilDeadline < 5 * 60 * 1000;

  const handleConfirm = async () => {
    if (!confirm('Confirmez-vous avoir livré le client ?')) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/payment-requests/${request.reference}/confirm-delivery`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ note: note || undefined }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');

      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`card p-6 border-l-4 ${
        isUrgent
          ? 'border-l-red-500 bg-red-50'
          : isOverdue
          ? 'border-l-red-400 bg-red-50'
          : 'border-l-etorf-primary'
      }`}
    >
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="font-semibold text-etorf-neutral-900">
            {request.offers.name}
          </h3>
          <p className="text-xs font-mono text-etorf-neutral-500 mt-1">
            Réf : {request.reference}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xl font-bold text-etorf-primary">
            {Number(request.amount_expected).toLocaleString()} {request.currency}
          </p>
        </div>
      </div>

      {/* Échéance */}
      <div
        className={`rounded p-3 mb-4 text-sm ${
          isUrgent || isOverdue
            ? 'bg-red-100 border border-red-300'
            : 'bg-etorf-neutral-100 border border-etorf-neutral-200'
        }`}
      >
        <div className="flex justify-between items-center">
          <span className="text-etorf-neutral-700">
            Échéance :
          </span>
          <span className="font-semibold">
            {deadlineDate.toLocaleString('fr-FR')}
          </span>
        </div>
        <div className="flex justify-between items-center mt-1">
          <span className="text-etorf-neutral-700">Temps restant :</span>
          <span
            className={`font-semibold ${
              isOverdue ? 'text-red-700' : isUrgent ? 'text-red-700' : 'text-etorf-primary'
            }`}
          >
            {isOverdue
              ? '⚠️ Dépassée'
              : `${hoursLeft}h ${minutesLeft}min`}
          </span>
        </div>
      </div>

      {/* Statut des confirmations */}
      <div className="grid grid-cols-2 gap-2 mb-4">
        <div
          className={`p-3 rounded border text-sm ${
            receiverConfirmed
              ? 'border-green-200 bg-green-50'
              : 'border-etorf-neutral-200 bg-white'
          }`}
        >
          <p className="text-xs text-etorf-neutral-500">Vous (receveur)</p>
          <p className="font-medium mt-1">
            {receiverConfirmed ? '✅ Confirmé' : '⏳ À confirmer'}
          </p>
        </div>
        <div
          className={`p-3 rounded border text-sm ${
            clientConfirmed
              ? 'border-green-200 bg-green-50'
              : 'border-etorf-neutral-200 bg-white'
          }`}
        >
          <p className="text-xs text-etorf-neutral-500">Client</p>
          <p className="font-medium mt-1">
            {clientConfirmed ? '✅ Confirmé' : '⏳ En attente'}
          </p>
        </div>
      </div>

      {error && <div className="alert-danger mb-4 text-sm">{error}</div>}

      {!receiverConfirmed ? (
        <>
          <div className="mb-3">
            <label className="label text-sm">Note (optionnel)</label>
            <textarea
              rows={2}
              className="input text-sm"
              placeholder="Ex : Colis livré en main propre"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <button
            onClick={handleConfirm}
            disabled={loading}
            className="btn-primary w-full"
          >
            {loading ? 'Confirmation...' : '✅ Confirmer la livraison'}
          </button>
        </>
      ) : (
        <div className="alert-success text-sm">
          <strong>✅ Vous avez confirmé la livraison.</strong>
          <p className="mt-1">
            {clientConfirmed
              ? 'Le client a aussi confirmé. La transaction est conclue.'
              : 'En attente de la confirmation du client.'}
          </p>
        </div>
      )}
    </div>
  );
}
