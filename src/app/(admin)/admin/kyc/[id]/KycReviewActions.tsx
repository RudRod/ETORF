'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function KycReviewActions({
  documentId,
}: {
  documentId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  const approve = async () => {
    if (!confirm('Approuver ce dossier KYC ? Le projet sera activé.')) return;

    setLoading('approve');
    setError(null);

    try {
      const res = await fetch(`/api/admin/kyc/${documentId}/approve`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');

      router.push('/admin/kyc');
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(null);
    }
  };

  const reject = async () => {
    if (!rejectionReason.trim() || rejectionReason.trim().length < 5) {
      setError('Motif de rejet requis (5 caractères minimum)');
      return;
    }

    setLoading('reject');
    setError(null);

    try {
      const res = await fetch(`/api/admin/kyc/${documentId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: rejectionReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');

      router.push('/admin/kyc');
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-3">
      {error && <div className="alert-danger text-sm">{error}</div>}

      {!showRejectForm ? (
        <>
          <button
            onClick={approve}
            disabled={loading !== null}
            className="btn-primary w-full"
          >
            {loading === 'approve' ? 'Approbation...' : '✅ Approuver'}
          </button>
          <button
            onClick={() => setShowRejectForm(true)}
            disabled={loading !== null}
            className="btn-danger w-full"
          >
            ❌ Rejeter
          </button>
        </>
      ) : (
        <>
          <div>
            <label className="label">Motif du rejet</label>
            <textarea
              rows={3}
              className="input"
              placeholder="Ex : Pièce d'identité illisible, URL invalide, etc."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                setShowRejectForm(false);
                setRejectionReason('');
                setError(null);
              }}
              disabled={loading !== null}
              className="btn-ghost flex-1"
            >
              Annuler
            </button>
            <button
              onClick={reject}
              disabled={loading !== null}
              className="btn-danger flex-1"
            >
              {loading === 'reject' ? 'Rejet...' : 'Confirmer le rejet'}
            </button>
          </div>
        </>
      )}
    </div>
  );
            }
