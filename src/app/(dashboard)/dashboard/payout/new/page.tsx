'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function NewCampaignPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    reason: '',
    description: '',
    default_amount: '',
    notes: '',
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const payload: any = {
        reason: form.reason,
        description: form.description || undefined,
        notes: form.notes || undefined,
      };
      if (form.default_amount) {
        payload.default_amount = Number(form.default_amount);
      }

      const res = await fetch('/api/payout/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Erreur lors de la création');

      router.push(`/dashboard/payout/${data.data.campaign.slug}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container-page py-10 max-w-2xl">
      <Link href="/dashboard/payout" className="text-sm text-etorf-primary hover:underline mb-4 inline-block">
        ← Retour aux campagnes
      </Link>

      <h1 className="text-2xl font-bold text-etorf-neutral-900 mb-6">
        Nouvelle campagne de rémunération
      </h1>

      {error && <div className="alert-danger mb-6">{error}</div>}

      <form onSubmit={handleSubmit} className="card p-6 space-y-4">
        <div>
          <label className="label">Motif de la campagne</label>
          <input
            type="text"
            name="reason"
            required
            placeholder="Ex : Salaires Décembre 2026, Don association..."
            className="input"
            value={form.reason}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Description (optionnel)</label>
          <textarea
            name="description"
            rows={3}
            className="input"
            value={form.description}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Montant par défaut (optionnel, FCFA)</label>
          <input
            type="number"
            name="default_amount"
            min="1"
            className="input"
            value={form.default_amount}
            onChange={handleChange}
          />
          <p className="text-xs text-etorf-neutral-500 mt-1">
            Sera proposé par défaut aux destinataires.
          </p>
        </div>

        <div>
          <label className="label">Notes internes (optionnel)</label>
          <textarea
            name="notes"
            rows={2}
            className="input"
            value={form.notes}
            onChange={handleChange}
          />
        </div>

        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? 'Création...' : 'Créer la campagne'}
        </button>
      </form>
    </div>
  );
      }
