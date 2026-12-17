'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LicenseActions({
  receiverId,
  currentStatus,
  currentLicenseEnd,
}: {
  receiverId: string;
  currentStatus: string;
  currentLicenseEnd: string | null;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const updateStatus = async (newStatus: string) => {
    if (!confirm(`Changer le statut en "${newStatus}" ?`)) return;

    setLoading(newStatus);
    setError(null);

    try {
      const res = await fetch(`/api/admin/receivers/${receiverId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');

      router.refresh();
    } catch (err: any) {
      setError(err.message);
      alert('Erreur : ' + err.message);
    } finally {
      setLoading(null);
    }
  };

  const extendLicense = async (days: number) => {
    setLoading('extend');

    try {
      const res = await fetch(`/api/admin/receivers/${receiverId}/extend-license`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');

      router.refresh();
    } catch (err: any) {
      setError(err.message);
      alert('Erreur : ' + err.message);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="flex gap-1 justify-end">
      {currentStatus === 'active' && (
        <>
          <button
            onClick={() => extendLicense(30)}
            disabled={loading !== null}
            className="btn-ghost text-xs px-2 py-1"
            title="Prolonger de 30 jours"
          >
            +30j
          </button>
          <button
            onClick={() => updateStatus('suspended')}
            disabled={loading !== null}
            className="btn-ghost text-xs px-2 py-1 text-etorf-danger"
            title="Suspendre"
          >
            ⏸
          </button>
        </>
      )}
      {currentStatus === 'suspended' && (
        <button
          onClick={() => updateStatus('active')}
          disabled={loading !== null}
          className="btn-ghost text-xs px-2 py-1 text-green-600"
          title="Réactiver"
        >
          ▶ Réactiver
        </button>
      )}
      {currentStatus === 'pending_review' && (
        <span className="text-xs text-etorf-neutral-400">En attente KYC</span>
      )}
    </div>
  );
}
