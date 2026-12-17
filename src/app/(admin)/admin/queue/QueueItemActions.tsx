'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function QueueItemActions({
  itemId,
  currentStatus,
}: {
  itemId: string;
  currentStatus: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const updateStatus = async (newStatus: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/queue/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error('Erreur');
      router.refresh();
    } catch (err: any) {
      alert('Erreur : ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {currentStatus === 'open' && (
        <button
          onClick={() => updateStatus('in_progress')}
          disabled={loading}
          className="btn-secondary text-xs"
        >
          {loading ? '...' : 'Prendre en charge'}
        </button>
      )}
      {currentStatus === 'in_progress' && (
        <button
          onClick={() => updateStatus('resolved')}
          disabled={loading}
          className="btn-primary text-xs"
        >
          {loading ? '...' : '✅ Marquer résolu'}
        </button>
      )}
    </>
  );
}
