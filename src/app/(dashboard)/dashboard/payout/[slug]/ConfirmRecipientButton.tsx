'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ConfirmRecipientButton({ recipientId }: { recipientId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [transactionId, setTransactionId] = useState('');
  const [nameMatch, setNameMatch] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/payout/recipients/${recipientId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name_match: nameMatch,
          transaction_id: transactionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');
      setOpen(false);
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-primary text-xs px-3 py-1.5">
        Confirmer
      </button>

      {open && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h3 className="font-semibold text-lg mb-4">Confirmer le paiement</h3>

            {error && <div className="alert-danger mb-4 text-sm">{error}</div>}

            <div className="space-y-4">
              <div>
                <label className="label">ID de transaction Mobile Money</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Ex : TX123456789"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                />
              </div>

              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={nameMatch}
                  onChange={(e) => setNameMatch(e.target.checked)}
                  className="mt-1"
                />
                <span className="text-sm text-etorf-neutral-700">
                  Je confirme que le nom affiché sur le numéro du destinataire correspond
                  au nom enregistré.
                </span>
              </label>

              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setOpen(false)}
                  className="btn-ghost"
                  disabled={loading}
                >
                  Annuler
                </button>
                <button
                  onClick={handleConfirm}
                  className="btn-primary"
                  disabled={loading || !transactionId || !nameMatch}
                >
                  {loading ? 'Confirmation...' : 'Confirmer le paiement'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
