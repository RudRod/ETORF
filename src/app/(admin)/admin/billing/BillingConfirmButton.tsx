'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function BillingConfirmButton({
  licenseId,
}: {
  licenseId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [reference, setReference] = useState('');
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/admin/licenses/${licenseId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payment_reference: reference.trim() || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');

      setShowForm(false);
      setReference('');
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!showForm) {
    return (
      <button
        onClick={() => setShowForm(true)}
        className="btn-primary text-xs px-3 py-1.5"
      >
        Confirmer
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2 min-w-[200px]">
      {error && <div className="text-xs text-red-600">{error}</div>}
      <input
        type="text"
        className="input text-xs"
        placeholder="Référence paiement (optionnel)"
        value={reference}
        onChange={(e) => setReference(e.target.value)}
      />
      <div className="flex gap-1 justify-end">
        <button
          onClick={() => {
            setShowForm(false);
            setError(null);
          }}
          disabled={loading}
          className="btn-ghost text-xs px-2"
        >
          Annuler
        </button>
        <button
          onClick={confirm}
          disabled={loading}
          className="btn-primary text-xs px-2"
        >
          {loading ? '...' : 'Confirmer'}
        </button>
      </div>
    </div>
  );
}
