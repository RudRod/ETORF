'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Request = {
  id: string;
  reference: string;
  amount_expected: number;
  currency: string;
  validated_at: string;
  offers: {
    name: string;
    delivery_interval_hours: number | null;
  };
  fund_receivers: {
    display_name: string;
  };
};

export default function SetDeliveryMaxCard({ request }: { request: Request }) {
  const router = useRouter();
  const [hours, setHours] = useState<string>(
    request.offers.delivery_interval_hours?.toString() || ''
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const hoursNum = parseInt(hours, 10);
    if (isNaN(hoursNum) || hoursNum < 1 || hoursNum > 720) {
      setError('Entrez un nombre entre 1 et 720 heures');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(
        `/api/payment-requests/${request.reference}/set-delivery-max`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ delivery_max_time_hours: hoursNum }),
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
    <div className="card p-6 border-l-4 border-l-etorf-accent">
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

      <div className="bg-etorf-accent/10 border border-etorf-accent/30 rounded p-3 mb-4 text-sm">
        <strong>⏱️ Action requise</strong>
        <p className="mt-1 text-etorf-neutral-700">
          Vous avez validé ce paiement. Précisez le temps max approximatif
          pour satisfaire le client.
          {request.offers.delivery_interval_hours && (
            <>
              {' '}
              <em>
                (Intervalle indicatif de l'offre :{' '}
                {request.offers.delivery_interval_hours}h)
              </em>
            </>
          )}
        </p>
      </div>

      {error && <div className="alert-danger mb-4 text-sm">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="label">
            Temps max pour satisfaire le client (heures)
          </label>
          <input
            type="number"
            min="1"
            max="720"
            required
            className="input"
            placeholder="Ex : 24"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
          <p className="text-xs text-etorf-neutral-500 mt-1">
            Le client sera notifié et devra confirmer la réception.
            Une alerte finale sera envoyée 5 min avant l'échéance.
          </p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full"
        >
          {loading ? 'Enregistrement...' : 'Définir le temps max'}
        </button>
      </form>
    </div>
  );
}
