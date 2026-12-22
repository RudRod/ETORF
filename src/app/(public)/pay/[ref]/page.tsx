'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { COUNTRY_NAMES, getCurrencyForCountry } from '@/lib/currency/countries';

type PaymentRequest = {
  id: string;
  reference: string;
  amount_expected: number;
  currency: string;
  status: string;
  expires_at: string;
  offer: {
    name: string;
    description?: string;
    delivery_type?: string;
    delivery_mechanism?: string;
    delivery_interval_hours?: number;
  };
  receiver: { name: string; phone?: string };
  client_email?: string | null;
};

export default function PayPage() {
  const params = useParams();
  const ref = params.ref as string;

  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [operator, setOperator] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientCountry, setClientCountry] = useState('');
  const [clientCurrency, setClientCurrency] = useState('XOF');
  const [conversionRate, setConversionRate] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/payment-requests/${ref}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Demande introuvable');
        setRequest(data.data.payment_request);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [ref]);

  // Charger la conversion quand le pays change
  useEffect(() => {
    (async () => {
      if (!clientCountry || !request) return;
      const currency = getCurrencyForCountry(clientCountry);
      setClientCurrency(currency);

      if (currency === request.currency) {
        setConversionRate(1);
        return;
      }

      try {
        const res = await fetch(
          `/api/currency/rates?from=${currency}&to=${request.currency}&amount=1`
        );
        const data = await res.json();
        if (res.ok && data.data?.rate) {
          setConversionRate(data.data.rate);
        } else {
          setConversionRate(null);
        }
      } catch {
        setConversionRate(null);
      }
    })();
  }, [clientCountry, request]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch(`/api/payment-requests/${ref}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transaction_id: transactionId,
          client_operator: operator,
          client_email: clientEmail,
          client_country: clientCountry || undefined,
          client_currency: clientCurrency || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur lors de la soumission');
      setSubmitted(true);
    } catch (err: any) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-etorf-neutral-500">Chargement...</p>
      </div>
    );
  }

  if (error || !request) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-md w-full card p-8 text-center">
          <div className="text-5xl mb-4">❌</div>
          <h1 className="text-xl font-bold text-etorf-neutral-900 mb-2">
            Demande introuvable
          </h1>
          <p className="text-etorf-neutral-600">{error || 'Référence invalide'}</p>
          <Link href="/" className="btn-primary mt-6 inline-flex">
            Retour à l'accueil
          </Link>
        </div>
      </div>
    );
  }

  const requiresDeliveryConfirmation =
    request.offer.delivery_type === 'after_payment' &&
    request.offer.delivery_mechanism === 'manual';

  const deliveryIntervalHours = request.offer.delivery_interval_hours;

  if (submitted) {
    return (
      <div className="min-h-screen bg-etorf-neutral-50 py-10 px-4">
        <div className="max-w-md mx-auto card p-8 text-center">
          <div className="text-5xl mb-4">✅</div>
          <h1 className="text-xl font-bold text-etorf-neutral-900 mb-2">
            Paiement soumis
          </h1>
          <p className="text-etorf-neutral-600 mb-4">
            Votre ID de transaction a été enregistré. Le receveur va confirmer votre paiement.
          </p>
          <div className="bg-etorf-primary/10 rounded p-4 mb-4">
            <p className="text-xs text-etorf-neutral-500 mb-1">
              Conservez cette référence :
            </p>
            <p className="text-2xl font-mono font-bold text-etorf-primary">
              {request.reference}
            </p>
          </div>

          {requiresDeliveryConfirmation && (
            <div className="alert-info text-sm text-left mb-4">
              <strong>📦 Livraison manuelle requise</strong>
              <p className="mt-1">
                Vous recevrez un email dès que le receveur aura validé votre paiement.
                Vous devrez alors <strong>confirmer la réception</strong> de votre
                commande sur la page de la transaction.
              </p>
            </div>
          )}

          <Link href={`/t/${request.reference}`} className="btn-primary w-full">
            Suivre ma transaction
          </Link>
        </div>
      </div>
    );
  }

  const expired = new Date(request.expires_at) < new Date();

  // Montant converti dans la devise du client
  const convertedAmount =
    conversionRate && clientCurrency !== request.currency
      ? Number(request.amount_expected) / conversionRate
      : null;

  return (
    <div className="min-h-screen bg-etorf-neutral-50 py-10 px-4">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-6">
          <Link href="/" className="text-2xl font-bold text-etorf-primary">
            ETORF
          </Link>
        </div>

        {/* Récap offre */}
        <div className="card p-6 mb-4">
          <h1 className="text-xl font-bold text-etorf-neutral-900 mb-1">
            {request.offer.name}
          </h1>
          {request.offer.description && (
            <p className="text-sm text-etorf-neutral-600 mb-3">
              {request.offer.description}
            </p>
          )}

          {requiresDeliveryConfirmation && deliveryIntervalHours && (
            <div className="bg-etorf-accent/10 border border-etorf-accent/30 rounded p-3 mb-3 text-xs text-etorf-neutral-700">
              <strong>📦 Livraison sous {deliveryIntervalHours}h</strong>
              <p className="mt-1">
                Le receveur s'engage à vous livrer dans cet intervalle.
                Vous devrez confirmer la réception après validation du paiement.
              </p>
            </div>
          )}

          <div className="flex justify-between items-center pt-3 border-t border-etorf-neutral-200">
            <span className="text-etorf-neutral-600">Montant à payer</span>
            <span className="text-2xl font-bold text-etorf-primary">
              {Number(request.amount_expected).toLocaleString()} {request.currency}
            </span>
          </div>

          {convertedAmount !== null && clientCurrency !== request.currency && (
            <div className="mt-3 pt-3 border-t border-etorf-neutral-200 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-etorf-neutral-600">
                  Équivalent en {clientCurrency}
                </span>
                <span className="font-semibold text-etorf-neutral-900">
                  ≈ {convertedAmount.toLocaleString('fr-FR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  {clientCurrency}
                </span>
              </div>
              <p className="text-xs text-etorf-neutral-500 mt-1">
                Taux : 1 {clientCurrency} = {conversionRate?.toFixed(2)} {request.currency}
              </p>
            </div>
          )}
        </div>

        {/* Référence unique */}
        <div className="card p-6 mb-4 bg-etorf-primary/5 border-2 border-etorf-primary/30">
          <p className="text-xs uppercase tracking-wider text-etorf-primary font-semibold mb-1">
            ⚠️ Référence unique à noter absolument
          </p>
          <p className="text-3xl font-mono font-bold text-etorf-primary text-center my-3">
            {request.reference}
          </p>
          <p className="text-xs text-etorf-neutral-600 text-center">
            Vous devrez la mentionner dans le motif de votre transfert Mobile Money.
            Sans elle, votre paiement ne pourra pas être vérifié.
          </p>
        </div>

        {/* Instructions */}
        <div className="card p-6 mb-4">
          <h2 className="font-semibold text-etorf-neutral-900 mb-3">
            Comment payer ?
          </h2>
          <ol className="space-y-2 text-sm text-etorf-neutral-700 list-decimal list-inside">
            <li>
              Envoyez <strong>{Number(request.amount_expected).toLocaleString()} {request.currency}</strong> au numéro{' '}
              <strong>{request.receiver.name}</strong>
            </li>
            <li>
              Mentionnez la référence <strong>{request.reference}</strong> dans le motif
            </li>
            <li>
              Notez l'ID de transaction que vous recevrez par SMS
            </li>
            <li>
              Saisissez ci-dessous l'ID de transaction pour confirmer
            </li>
          </ol>
        </div>

        {/* Formulaire */}
        {expired ? (
          <div className="alert-danger">
            Cette demande a expiré. Contactez le receveur pour en créer une nouvelle.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="card p-6 space-y-4">
            {submitError && <div className="alert-danger">{submitError}</div>}

            <div>
              <label className="label">Votre pays</label>
              <select
                className="input"
                value={clientCountry}
                onChange={(e) => setClientCountry(e.target.value)}
              >
                <option value="">— Sélectionnez —</option>
                {Object.entries(COUNTRY_NAMES).map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-etorf-neutral-500 mt-1">
                Pour afficher le montant dans votre devise locale
              </p>
            </div>

            <div>
              <label className="label">Votre opérateur</label>
              <select
                required
                className="input"
                value={operator}
                onChange={(e) => setOperator(e.target.value)}
              >
                <option value="">— Sélectionnez —</option>
                <option value="MTN">MTN</option>
                <option value="Moov">Moov</option>
                <option value="Celtiis">Celtiis</option>
                <option value="Wave">Wave</option>
                <option value="Autre">Autre</option>
              </select>
            </div>

            <div>
              <label className="label">ID de transaction</label>
              <input
                type="text"
                required
                className="input font-mono"
                placeholder="Ex : TX123456789"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
              />
              <p className="text-xs text-etorf-neutral-500 mt-1">
                Vous le trouverez dans le SMS de confirmation de votre opérateur.
              </p>
            </div>

            <div>
              <label className="label">
                Votre email {requiresDeliveryConfirmation && <span className="text-etorf-danger">*</span>}
              </label>
              <input
                type="email"
                required={requiresDeliveryConfirmation}
                className="input"
                placeholder="vous@exemple.com"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
              />
              <p className="text-xs text-etorf-neutral-500 mt-1">
                {requiresDeliveryConfirmation
                  ? 'Vous recevrez un email pour confirmer la réception de votre commande.'
                  : 'Optionnel — pour recevoir votre reçu par email.'}
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full"
            >
              {submitting ? 'Envoi...' : 'Confirmer mon paiement'}
            </button>
          </form>
        )}

        <p className="text-center text-xs text-etorf-neutral-400 mt-6">
          © 2026 ETORF, filiale de Nour Enterprises BJ
        </p>
      </div>
    </div>
  );
}
