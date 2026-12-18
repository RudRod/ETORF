'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ExportPanel({
  receiverId,
  smsCount,
}: {
  receiverId: string;
  smsCount: number;
}) {
  const router = useRouter();
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exported, setExported] = useState(false);
  const [purgeConfirm, setPurgeConfirm] = useState(false);
  const [purgeConfirmText, setPurgeConfirmText] = useState('');

  const handleExport = async () => {
    setLoading('export');
    setError(null);

    try {
      const body: any = {
        receiver_id: receiverId,
        format,
      };
      if (periodStart) body.period_start = new Date(periodStart).toISOString();
      if (periodEnd) body.period_end = new Date(periodEnd).toISOString();

      const res = await fetch('/api/exports/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Erreur lors de l\'export');
      }

      // Téléchargement
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `etorf-export-${receiverId.slice(0, 8)}-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      setExported(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(null);
    }
  };

  const handlePurge = async () => {
    if (purgeConfirmText !== 'PURGER') {
      setError('Tapez exactement "PURGER" pour confirmer');
      return;
    }

    setLoading('purge');
    setError(null);

    try {
      const res = await fetch('/api/exports/purge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiver_id: receiverId,
          confirm: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur lors de la purge');

      alert(`${data.data.purged_count} SMS purgé(s) définitivement`);
      setPurgeConfirm(false);
      setPurgeConfirmText('');
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      {error && <div className="alert-danger">{error}</div>}

      {/* ============ EXPORT ============ */}
      <div className="card p-6">
        <h2 className="font-semibold text-etorf-neutral-900 mb-4">
          📥 Télécharger mes données
        </h2>
        <p className="text-sm text-etorf-neutral-600 mb-4">
          L'export contient : transactions, reçus, SMS (non purgés) et litiges.
          Utilisez-le comme sauvegarde ou pour analyse externe.
        </p>

        <div className="grid gap-4 md:grid-cols-2 mb-4">
          <div>
            <label className="label">Format</label>
            <select
              className="input"
              value={format}
              onChange={(e) => setFormat(e.target.value as 'csv' | 'json')}
            >
              <option value="csv">CSV (tableur)</option>
              <option value="json">JSON (développeur)</option>
            </select>
          </div>
          <div>
            <label className="label">Période (optionnel)</label>
            <div className="flex gap-2">
              <input
                type="date"
                className="input text-xs"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                placeholder="Début"
              />
              <input
                type="date"
                className="input text-xs"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                placeholder="Fin"
              />
            </div>
          </div>
        </div>

        <button
          onClick={handleExport}
          disabled={loading !== null}
          className="btn-primary"
        >
          {loading === 'export'
            ? '⏳ Génération en cours...'
            : '📥 Télécharger l\'export'}
        </button>

        {exported && (
          <div className="alert-success mt-4 text-sm">
            ✅ Export téléchargé. Vous pouvez maintenant purger les SMS
            en toute sécurité (ils sont sauvegardés dans votre export).
          </div>
        )}
      </div>

      {/* ============ PURGE SMS ============ */}
      <div className="card p-6 border-2 border-red-200">
        <h2 className="font-semibold text-red-700 mb-2">
          ⚠️ Purger les SMS ({smsCount})
        </h2>
        <p className="text-sm text-etorf-neutral-600 mb-4">
          La purge <strong>anonymise définitivement</strong> le contenu des SMS
          stockés par ETORF. Cette action est <strong>irréversible</strong>.
          Assurez-vous d'avoir téléchargé votre export avant.
        </p>

        {!purgeConfirm ? (
          <button
            onClick={() => setPurgeConfirm(true)}
            disabled={smsCount === 0 || loading !== null}
            className="btn-danger"
          >
            🗑️ Purger les {smsCount} SMS
          </button>
        ) : (
          <div className="space-y-3">
            <div className="alert-danger text-sm">
              <strong>⚠️ Confirmation obligatoire</strong>
              <p className="mt-1">
                Tapez exactement <strong>PURGER</strong> pour confirmer
                l'anonymisation définitive des SMS.
              </p>
            </div>
            <input
              type="text"
              className="input"
              placeholder="Tapez PURGER"
              value={purgeConfirmText}
              onChange={(e) => setPurgeConfirmText(e.target.value)}
            />
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setPurgeConfirm(false);
                  setPurgeConfirmText('');
                  setError(null);
                }}
                disabled={loading !== null}
                className="btn-ghost"
              >
                Annuler
              </button>
              <button
                onClick={handlePurge}
                disabled={
                  loading !== null || purgeConfirmText !== 'PURGER'
                }
                className="btn-danger"
              >
                {loading === 'purge'
                  ? '⏳ Purge...'
                  : '🗑️ Confirmer la purge'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Info RGPD-like */}
      <div className="alert-info text-sm">
        <strong>ℹ️ Vos droits</strong>
        <p className="mt-1">
          Conformément à notre politique de confidentialité, vous pouvez
          exporter vos données à tout moment. Après export, la purge des SMS
          est optionnelle mais recommandée (ETORF ne conserve que des traces
          minimales et anonymes).
        </p>
      </div>
    </div>
  );
  }
