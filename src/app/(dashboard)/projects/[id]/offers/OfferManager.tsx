'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Offer = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  delivery_type: 'before_payment' | 'after_payment';
  delivery_details: string | null;
  active: boolean;
  sort_order: number;
};

export default function OfferManager({
  projectId,
  initialOffers,
}: {
  projectId: string;
  initialOffers: Offer[];
}) {
  const router = useRouter();
  const [offers, setOffers] = useState<Offer[]>(initialOffers);
  const [editing, setEditing] = useState<Offer | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (data: any) => {
    setError(null);
    const url = editing ? `/api/offers/${editing.id}` : '/api/offers';
    const method = editing ? 'PATCH' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          project_id: projectId,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erreur');

      router.refresh();
      setShowForm(false);
      setEditing(null);

      // Recharger les offres via un hard refresh pour récupérer les nouvelles données
      window.location.reload();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleArchive = async (id: string) => {
    if (!confirm('Archiver cette offre ? Elle ne sera plus visible par les clients.')) return;

    try {
      const res = await fetch(`/api/offers/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erreur');
      setOffers(offers.filter((o) => o.id !== id));
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <>
      {error && <div className="alert-danger mb-4">{error}</div>}

      <div className="flex justify-end mb-4">
        <button
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
          className="btn-primary"
        >
          + Nouvelle offre
        </button>
      </div>

      {offers.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-5xl mb-4">🛍️</div>
          <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
            Aucune offre
          </h3>
          <p className="text-etorf-neutral-500 mb-6">
            Créez vos offres pour que vos clients puissent payer via ETORF.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {offers.map((offer) => (
            <div key={offer.id} className="card-hover p-6">
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-semibold text-etorf-neutral-900">
                  {offer.name}
                </h3>
                <span className="text-lg font-bold text-etorf-primary">
                  {Number(offer.price).toLocaleString()} {offer.currency}
                </span>
              </div>
              {offer.description && (
                <p className="text-sm text-etorf-neutral-600 mb-3">
                  {offer.description}
                </p>
              )}
              <div className="mb-3">
                <span
                  className={`badge ${
                    offer.delivery_type === 'before_payment'
                      ? 'badge-warning'
                      : 'badge-success'
                  } text-xs`}
                >
                  {offer.delivery_type === 'before_payment'
                    ? '📦 Livraison avant paiement'
                    : '✅ Livraison après paiement'}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setEditing(offer);
                    setShowForm(true);
                  }}
                  className="btn-ghost text-sm"
                >
                  Modifier
                </button>
                <button
                  onClick={() => handleArchive(offer.id)}
                  className="btn-ghost text-sm text-etorf-danger"
                >
                  Archiver
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <OfferFormModal
          editing={editing}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
          onSave={handleSave}
        />
      )}
    </>
  );
}

function OfferFormModal({
  editing,
  onClose,
  onSave,
}: {
  editing: Offer | null;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
}) {
  const [form, setForm] = useState({
    name: editing?.name || '',
    description: editing?.description || '',
    price: editing?.price?.toString() || '',
    delivery_type: editing?.delivery_type || 'after_payment',
    delivery_details: editing?.delivery_details || '',
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSave({
        name: form.name,
        description: form.description || undefined,
        price: Number(form.price),
        delivery_type: form.delivery_type,
        delivery_details: form.delivery_details || undefined,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-lg max-w-lg w-full p-6 my-8">
        <h3 className="font-semibold text-lg mb-4">
          {editing ? 'Modifier l\'offre' : 'Nouvelle offre'}
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Nom de l'offre</label>
            <input
              type="text"
              name="name"
              required
              className="input"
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

          <div>
            <label className="label">Prix (FCFA)</label>
            <input
              type="number"
              name="price"
              required
              min="1"
              className="input"
              value={form.price}
              onChange={handleChange}
            />
          </div>

          <div>
            <label className="label">
              Livraison avant ou après paiement ?
            </label>
            <select
              name="delivery_type"
              required
              className="input"
              value={form.delivery_type}
              onChange={handleChange}
            >
              <option value="before_payment">Avant paiement (le client reçoit d'abord)</option>
              <option value="after_payment">Après paiement (livraison après confirmation)</option>
            </select>
            <p className="text-xs text-etorf-neutral-500 mt-1">
              Cette information est obligatoire et visible par le client.
            </p>
          </div>

          <div>
            <label className="label">Détails de la livraison (optionnel)</label>
            <textarea
              name="delivery_details"
              rows={2}
              className="input"
              placeholder="Ex : Lien de téléchargement envoyé par email..."
              value={form.delivery_details}
              onChange={handleChange}
            />
          </div>

          <div className="flex gap-2 justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-ghost"
              disabled={loading}
            >
              Annuler
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={loading}
            >
              {loading ? 'Enregistrement...' : editing ? 'Enregistrer' : 'Créer l\'offre'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
          }
