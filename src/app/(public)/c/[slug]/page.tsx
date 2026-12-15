'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

type Campaign = {
  id: string;
  slug: string;
  reason: string;
  description?: string;
  default_amount?: number;
  active: boolean;
};

export default function PublicCampaignPage() {
  const params = useParams();
  const slug = params.slug as string;

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    operator: '',
    display_name_expected: '',
    amount_expected: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<any>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/payout/campaigns/${slug}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Campagne introuvable');
        setCampaign(data.data.campaign);
      } catch (err: any) {
        setLoadError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [slug]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch('/api/payout/recipients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaign_slug: slug,
          full_name: form.full_name,
          phone: form.phone,
          operator: form.operator,
          display_name_expected: form.display_name_expected,
          amount_expected: Number(form.amount_expected),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur lors de l'inscription");
      setSuccessData(data.data);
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

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-md w-full card p-8 text-center">
          <div className="text-5xl mb-4">❌</div>
          <h1 className="text-xl font-bold text-etorf-neutral-900 mb-2">
            Campagne indisponible
          </h1>
          <p className="text-etorf-neutral-600">{loadError}</p>
          <Link href="/" className="btn-primary mt-6 inline-flex">
            Retour à l'accueil
          </Link>
        </div>
      </div>
    );
  }

  if (successData) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-etorf-neutral-50">
        <div className="max-w-md w-full card p-8 text-center">
          <div className="text-5xl mb-4">✅</div>
          <h1 className="text-xl font-bold text-etorf-neutral-900 mb-2">
            Inscription enregistrée
          </h1>
          <p className="text-etorf-neutral-600 mb-4">
            Le payeur va confirmer votre paiement. Gardez cette page ouverte ou
            notez votre identifiant :
          </p>
          <div className="bg-etorf-neutral-100 rounded p-3 font-mono text-sm mb-4 break-all">
            {successData.recipient.id}
          </div>
          <p className="text-xs text-etorf-neutral-500">
            Vous recevrez un reçu QR dès que le paiement sera confirmé.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-etorf-neutral-50 py-12 px-4">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-8">
          <Link href="/" className="text-2xl font-bold text-etorf-primary">
            ETORF
          </Link>
        </div>

        <div className="card p-6 mb-4">
          <h1 className="text-xl font-bold text-etorf-neutral-900 mb-2">
            {campaign?.reason}
          </h1>
          {campaign?.description && (
            <p className="text-etorf-neutral-600 text-sm">{campaign.description}</p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="card p-6 space-y-4">
          <h2 className="font-semibold text-etorf-neutral-900">
            Enregistrez votre numéro de réception
          </h2>

          {submitError && <div className="alert-danger">{submitError}</div>}

          <div>
            <label className="label">Nom complet</label>
            <input
              type="text"
              name="full_name"
              required
              className="input"
              value={form.full_name}
              onChange={handleChange}
            />
          </div>

          <div>
            <label className="label">Numéro Mobile Money</label>
            <input
              type="tel"
              name="phone"
              required
              placeholder="+229XXXXXXXX"
              className="input"
              value={form.phone}
              onChange={handleChange}
            />
          </div>

          <div>
            <label className="label">Opérateur</label>
            <select
              name="operator"
              required
              className="input"
              value={form.operator}
              onChange={handleChange}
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
            <label className="label">Nom que le numéro doit afficher</label>
            <input
              type="text"
              name="display_name_expected"
              required
              className="input"
              value={form.display_name_expected}
              onChange={handleChange}
            />
          </div>

          <div>
            <label className="label">Montant attendu (FCFA)</label>
            <input
              type="number"
              name="amount_expected"
              required
              min="1"
              className="input"
              defaultValue={campaign?.default_amount || ''}
              value={form.amount_expected}
              onChange={handleChange}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full"
          >
            {submitting ? 'Enregistrement...' : "S'enregistrer"}
          </button>
        </form>

        <p className="text-center text-xs text-etorf-neutral-400 mt-6">
          © 2026 ETORF, filiale de Nour Enterprises BJ
        </p>
      </div>
    </div>
  );
}
