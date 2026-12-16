'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const PROJECT_TYPES = [
  { value: 'website', label: 'Site web', emoji: '🌐', desc: 'Site avec paiements ETORF' },
  { value: 'app', label: 'Application', emoji: '📱', desc: 'Application mobile' },
  { value: 'marketplace', label: 'Marketplace', emoji: '🛒', desc: 'Plateforme multi-vendeurs' },
  { value: 'payout', label: 'Payout (entreprise)', emoji: '🏢', desc: 'Rémunération en masse' },
];

export default function NewProjectPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    type: 'website',
    name: '',
    description: '',
    site_url: '',
    emergency_phone: '',
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const payload: any = {
        type: form.type,
        name: form.name,
        description: form.description || undefined,
        emergency_phone: form.emergency_phone,
      };

      if (form.type !== 'payout') {
        payload.site_url = form.site_url;
      }

      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur lors de la création');

      // Stocker la réponse (clé secrète incluse) dans sessionStorage
      sessionStorage.setItem(
        'etorf_project_success',
        JSON.stringify({
          project: data.data.project,
          secret_key: data.data.secret_key,
        })
      );

      router.push('/projects/new/success');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const requiresUrl = form.type === 'website' || form.type === 'app' || form.type === 'marketplace';

  return (
    <div className="container-page py-10 max-w-2xl">
      <Link
        href="/dashboard"
        className="text-sm text-etorf-primary hover:underline mb-4 inline-block"
      >
        ← Retour au tableau de bord
      </Link>

      <h1 className="text-2xl font-bold text-etorf-neutral-900 mb-6">
        Créer un nouveau projet
      </h1>

      {error && <div className="alert-danger mb-6">{error}</div>}

      <form onSubmit={handleSubmit} className="card p-6 space-y-6">
        <div>
          <label className="label">Type de projet</label>
          <div className="grid grid-cols-2 gap-3">
            {PROJECT_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setForm({ ...form, type: t.value })}
                className={`p-4 rounded-lg border-2 text-left transition-colors ${
                  form.type === t.value
                    ? 'border-etorf-primary bg-etorf-primary/5'
                    : 'border-etorf-neutral-200 hover:border-etorf-neutral-300'
                }`}
              >
                <div className="text-2xl mb-1">{t.emoji}</div>
                <div className="font-semibold text-sm text-etorf-neutral-900">
                  {t.label}
                </div>
                <div className="text-xs text-etorf-neutral-500 mt-1">{t.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="label">Nom du projet</label>
          <input
            type="text"
            name="name"
            required
            className="input"
            placeholder="Ex : Ma boutique en ligne"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Description (optionnel)</label>
          <textarea
            name="description"
            rows={2}
            className="input"
            value={form.description}
            onChange={handleChange}
          />
        </div>

        {requiresUrl && (
          <div>
            <label className="label">URL du site / de l'app</label>
            <input
              type="url"
              name="site_url"
              required
              className="input"
              placeholder="https://mon-site.com"
              value={form.site_url}
              onChange={handleChange}
            />
          </div>
        )}

        <div>
          <label className="label">Numéro à joindre en urgence</label>
          <input
            type="tel"
            name="emergency_phone"
            required
            className="input"
            placeholder="+229XXXXXXXX"
            value={form.emergency_phone}
            onChange={handleChange}
          />
          <p className="text-xs text-etorf-neutral-500 mt-1">
            Format international requis. Ce numéro sera utilisé par ETORF en cas de
            litige.
          </p>
        </div>

        <div className="bg-etorf-neutral-50 border border-etorf-neutral-200 rounded p-4 text-xs text-etorf-neutral-600">
          <strong>Après validation par un administrateur (1 à 5 jours)</strong>, vous
          recevrez :
          <ul className="mt-2 space-y-1 list-disc list-inside">
            <li>Votre clé publique (visible)</li>
            <li>Votre clé secrète (affichée une seule fois)</li>
            <li>Votre bouton « Payer avec ETORF » intégrable</li>
          </ul>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full"
        >
          {loading ? 'Création...' : 'Créer le projet'}
        </button>
      </form>
    </div>
  );
}
