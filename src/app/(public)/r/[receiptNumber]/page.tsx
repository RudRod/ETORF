'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

type Receipt = {
  receipt_number: string;
  amount: number;
  currency: string;
  offer_name: string;
  receiver_name: string;
  issued_at: string;
  revoked: boolean;
  revoked_reason?: string;
};

export default function PublicReceiptPage() {
  const params = useParams();
  const receiptNumber = params.receiptNumber as string;

  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/r/${receiptNumber}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Reçu introuvable');
        setReceipt(data.data.receipt);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [receiptNumber]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-etorf-neutral-500">Vérification du reçu...</p>
      </div>
    );
  }

  if (error || !receipt) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-md w-full card p-8 text-center">
          <div className="text-5xl mb-4">❌</div>
          <h1 className="text-xl font-bold text-etorf-neutral-900 mb-2">
            Reçu introuvable
          </h1>
          <p className="text-etorf-neutral-600">{error || 'Numéro de reçu invalide'}</p>
          <Link href="/" className="btn-primary mt-6 inline-flex">
            Retour à l'accueil
          </Link>
        </div>
      </div>
    );
  }

  if (receipt.revoked) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-md w-full card p-8 text-center border-2 border-red-200">
          <div className="text-5xl mb-4">⚠️</div>
          <h1 className="text-xl font-bold text-red-700 mb-2">
            Reçu révoqué
          </h1>
          <p className="text-etorf-neutral-600 mb-2">
            Ce reçu a été annulé.
          </p>
          {receipt.revoked_reason && (
            <p className="text-sm text-etorf-neutral-500">
              Motif : {receipt.revoked_reason}
            </p>
          )}
          <Link href="/" className="btn-primary mt-6 inline-flex">
            Retour à l'accueil
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-etorf-neutral-50 py-10 px-4">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-6">
          <Link href="/" className="text-2xl font-bold text-etorf-primary">
            ETORF
          </Link>
        </div>

        <div className="card p-8">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-green-100 text-green-700 text-4xl mb-3">
              ✅
            </div>
            <h1 className="text-xl font-bold text-etorf-neutral-900">
              Reçu certifié ETORF
            </h1>
            <p className="text-xs font-mono text-etorf-neutral-500 mt-1">
              {receipt.receipt_number}
            </p>
          </div>

          <div className="space-y-3 text-sm border-t border-etorf-neutral-200 pt-6">
            <div className="flex justify-between">
              <span className="text-etorf-neutral-500">Montant</span>
              <span className="font-semibold text-etorf-neutral-900">
                {receipt.amount.toLocaleString()} {receipt.currency}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-etorf-neutral-500">Offre</span>
              <span className="font-medium text-etorf-neutral-900 text-right">
                {receipt.offer_name}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-etorf-neutral-500">Receveur</span>
              <span className="font-medium text-etorf-neutral-900 text-right">
                {receipt.receiver_name}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-etorf-neutral-500">Date d'émission</span>
              <span className="font-medium text-etorf-neutral-900">
                {new Date(receipt.issued_at).toLocaleString('fr-FR')}
              </span>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-etorf-neutral-200 text-center">
            <p className="text-xs text-etorf-neutral-500">
              Ce reçu est vérifié en temps réel par ETORF.
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-etorf-neutral-400 mt-6">
          © 2026 ETORF, filiale de Nour Enterprises BJ
        </p>
      </div>
    </div>
  );
            }
