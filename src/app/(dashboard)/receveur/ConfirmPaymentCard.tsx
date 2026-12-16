'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type PendingRequest = {
  id: string;
  reference: string;
  amount_expected: number;
  currency: string;
  status: string;
  created_at: string;
  submitted_at: string | null;
  client_operator: string | null;
  client_phone: string | null;
  transaction_id: string | null;
  client_email?: string | null;
  delivery_confirmation_required?: boolean;
  offers: {
    name: string;
    delivery_type?: string;
    delivery_mechanism?: string;
    delivery_interval_hours?: number;
  };
  fund_receivers: { display_name: string };
};

export default function ConfirmPaymentCard({ request }: { request: PendingRequest }) {
  const router = useRouter();
  const [mode, setMode] = useState<'manual' | 'sms'>('manual');
  const [amountOk, setAmountOk] = useState(false);
  const [datetimeOk, setDatetimeOk] = useState(false);
  const [operatorOk, setOperatorOk] = useState(false);
  const [rawSms, setRawSms] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allThreeChecked = amountOk && datetimeOk && operatorOk;

  // Détection livraison manuelle
  const offer = request.offers;
  const isManualDelivery =
    request.delivery_confirmation_required ||
    (offer?.delivery_type === 'after_payment' && offer?.delivery_mechanism === 'manual');

  const deliveryIntervalHours = offer?.delivery_interval_hours;

  const handleManualConfirm = async () => {
    if (!allThreeChecked) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/payment-requests/${request.reference}/manual-confirm`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount_ok: amountOk,
            datetime_ok: datetimeOk,
            operator_ok: operatorOk,
          }),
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

  const handleSmsConfirm = async () => {
    if (rawSms.length < 20) {
      setError('Le SMS semble trop court');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/payment-requests/${request.reference}/paste-sms`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ raw_sms: rawSms }),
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
    <div className="card p-6">
      {/* En-tête */}
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="font-semibold text-etorf-neutral-900">
            {offer.name}
          </h3>
          <p className="text-xs font-mono text-etorf-neutral-500 mt-1">
            Réf : {request.reference}
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-etorf-primary">
            {Number(request.amount_expected).toLocaleString()} {request.currency}
          </p>
          <span className="badge badge-warning text-xs mt-1">
            À confirmer
          </span>
        </div>
      </div>

      {/* Infos client */}
      <div className="grid grid-cols-2 gap-3 text-sm mb-4 pb-4 border-b border-etorf-neutral-200">
        <div>
          <p className="text-etorf-neutral-500 text-xs">Opérateur</p>
          <p className="font-medium">{request.client_operator || 'Non renseigné'}</p>
        </div>
        <div>
          <p className="text-etorf-neutral-500 text-xs">ID transaction</p>
          <p className="font-mono text-xs">{request.transaction_id || '—'}</p>
        </div>
      </div>

      {/* Bandeau livraison manuelle */}
      {isManualDelivery && (
        <div className="bg-etorf-accent/10 border border-etorf-accent/30 rounded p-3 mb-4 text-sm">
          <strong>📦 Livraison manuelle requise</strong>
          <p className="mt-1 text-etorf-neutral-700">
            Après avoir validé ce paiement, vous devrez préciser le{' '}
            <strong>temps max pour satisfaire le client</strong>.
            {deliveryIntervalHours && (
              <>
                {' '}
                <em>Intervalle indicatif de l'offre : {deliveryIntervalHours}h.</em>
              </>
            )}
          </p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setMode('manual')}
          className={`px-3 py-1.5 text-sm rounded-lg ${
            mode === 'manual'
              ? 'bg-etorf-primary text-white'
              : 'bg-etorf-neutral-100 text-etorf-neutral-600'
          }`}
        >
          ✋ Cocher manuellement
        </button>
        <button
          type="button"
          onClick={() => setMode('sms')}
          className={`px-3 py-1.5 text-sm rounded-lg ${
            mode === 'sms'
              ? 'bg-etorf-primary text-white'
              : 'bg-etorf-neutral-100 text-etorf-neutral-600'
          }`}
        >
          📩 Coller SMS
        </button>
      </div>

      {error && <div className="alert-danger mb-4 text-sm">{error}</div>}

      {mode === 'manual' ? (
        <>
          <p className="text-xs text-etorf-neutral-600 mb-3">
            Vérifiez votre Mobile Money et cochez les <strong>3 points obligatoires</strong> :
          </p>
          <div className="space-y-2 mb-4">
            <label className="flex items-center gap-2 cursor-pointer p-2 rounded hover:bg-etorf-neutral-50">
              <input
                type="checkbox"
                checked={amountOk}
                onChange={(e) => setAmountOk(e.target.checked)}
              />
              <span className="text-sm">
                Le montant reçu est de <strong>{Number(request.amount_expected).toLocaleString()} {request.currency}</strong>
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer p-2 rounded hover:bg-etorf-neutral-50">
              <input
                type="checkbox"
                checked={datetimeOk}
                onChange={(e) => setDatetimeOk(e.target.checked)}
              />
              <span className="text-sm">
                La date-heure du paiement est postérieure à la demande
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer p-2 rounded hover:bg-etorf-neutral-50">
              <input
                type="checkbox"
                checked={operatorOk}
                onChange={(e) => setOperatorOk(e.target.checked)}
              />
              <span className="text-sm">
                L'opérateur d'envoi est cohérent ({request.client_operator || '—'})
              </span>
            </label>
          </div>

          <button
            type="button"
            onClick={handleManualConfirm}
            disabled={!allThreeChecked || loading}
            className="btn-primary w-full"
          >
            {loading ? 'Confirmation...' : 'Confirmer les 3 points'}
          </button>
        </>
      ) : (
        <>
          <p className="text-xs text-etorf-neutral-600 mb-3">
            Collez le texte du SMS de réception de votre opérateur.
            ETORF analysera automatiquement les informations.
          </p>
          <textarea
            rows={4}
            className="input mb-3 font-mono text-xs"
            placeholder="Ex : Vous avez reçu 5000 FCFA de Jean Dupont le 15/12/2026..."
            value={rawSms}
            onChange={(e) => setRawSms(e.target.value)}
          />
          <button
            type="button"
            onClick={handleSmsConfirm}
            disabled={loading || rawSms.length < 20}
            className="btn-primary w-full"
          >
            {loading ? 'Analyse...' : 'Analyser et confirmer'}
          </button>
        </>
      )}
    </div>
  );
            }
