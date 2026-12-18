'use client';

import { useState } from 'react';

export default function ReportGenerator({ receiverId }: { receiverId: string }) {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCustom, setShowCustom] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const generate = async (
    frequency: string,
    customStart?: string,
    customEnd?: string
  ) => {
    setLoading(frequency);
    setError(null);

    try {
      const body: any = {
        frequency,
        receiver_id: receiverId,
        include_details: true,
      };
      if (customStart) body.start_date = new Date(customStart).toISOString();
      if (customEnd) body.end_date = new Date(customEnd).toISOString();

      const res = await fetch('/api/reports/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Erreur génération');
      }

      // Téléchargement du PDF
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `etorf-rapport-${frequency}-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="card p-6">
      <h2 className="font-semibold text-etorf-neutral-900 mb-4">
        Générer un rapport
      </h2>

      {error && <div className="alert-danger mb-4 text-sm">{error}</div>}

      {/* Boutons rapides */}
      <div className="grid gap-3 md:grid-cols-3 mb-4">
        <button
          onClick={() => generate('daily')}
          disabled={loading !== null}
          className="btn-primary"
        >
          {loading === 'daily' ? '⏳...' : '📅 Journalier'}
        </button>
        <button
          onClick={() => generate('weekly')}
          disabled={loading !== null}
          className="btn-primary"
        >
          {loading === 'weekly' ? '⏳...' : '📆 Hebdomadaire'}
        </button>
        <button
          onClick={() => generate('monthly')}
          disabled={loading !== null}
          className="btn-primary"
        >
          {loading === 'monthly' ? '⏳...' : '🗓️ Mensuel'}
        </button>
      </div>

      {/* Formulaire personnalisé */}
      <button
        onClick={() => setShowCustom(!showCustom)}
        className="btn-ghost text-sm"
      >
        {showCustom ? '▲ Masquer' : '▼ Personnaliser la période'}
      </button>

      {showCustom && (
        <div className="mt-4 pt-4 border-t border-etorf-neutral-200 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label text-sm">Date de début</label>
              <input
                type="date"
                className="input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <label className="label text-sm">Date de fin</label>
              <input
                type="date"
                className="input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
          <button
            onClick={() => generate('on_demand', startDate, endDate)}
            disabled={loading !== null || !startDate || !endDate}
            className="btn-primary w-full"
          >
            {loading === 'on_demand'
              ? '⏳ Génération...'
              : '📥 Télécharger le rapport personnalisé'}
          </button>
        </div>
      )}
    </div>
  );
      }
