'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function DisputeAdminActions({
  disputeId,
  caseType,
}: {
  disputeId: string;
  caseType: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showResolveForm, setShowResolveForm] = useState(false);

  const [resolutionCode, setResolutionCode] = useState('validated');
  const [resolution, setResolution] = useState('');
  const [issueWarning, setIssueWarning] = useState(false);
  const [warningReason, setWarningReason] = useState('');
  const [suspendReceiver, setSuspendReceiver] = useState(false);

  const isPayout = caseType === 'payout_case_a';

  const runAiAnalysis = async (action: string) => {
    setLoading(action);
    setError(null);

    try {
      const res = await fetch('/api/agent/dispute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dispute_id: disputeId,
          action,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');

      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(null);
    }
  };

  const submitDecision = async () => {
    if (!resolution.trim() || resolution.trim().length < 10) {
      setError('Décision requise (10 caractères minimum)');
      return;
    }

    setLoading('resolve');
    setError(null);

    try {
      const res = await fetch(`/api/disputes/${disputeId}/admin-decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resolution_code: resolutionCode,
          resolution: resolution.trim(),
          suspend_receiver: suspendReceiver,
          issue_warning: issueWarning,
          warning_reason: issueWarning ? warningReason.trim() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');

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

      {/* Actions IA */}
      <div className="space-y-2">
        <p className="text-xs text-etorf-neutral-500 mb-2">
          Aide à la décision (IA)
        </p>
        <button
          onClick={() =>
            runAiAnalysis(isPayout ? 'analyze_payout' : 'analyze')
          }
          disabled={loading !== null}
          className="btn-secondary w-full text-sm"
        >
          {loading === 'analyze' || loading === 'analyze_payout'
            ? '🤖 Analyse en cours...'
            : '🤖 Analyser avec l\'IA'}
        </button>
        <button
          onClick={() => runAiAnalysis('suggest_resolution')}
          disabled={loading !== null}
          className="btn-secondary w-full text-sm"
        >
          {loading === 'suggest_resolution'
            ? '💡 Suggestion...'
            : '💡 Demander une suggestion'}
        </button>
        <button
          onClick={() => runAiAnalysis('generate_email')}
          disabled={loading !== null}
          className="btn-secondary w-full text-sm"
        >
          {loading === 'generate_email'
            ? '📧 Génération...'
            : '📧 Générer email receveur'}
        </button>
      </div>

      <hr className="border-etorf-neutral-200" />

      {/* Décision admin */}
      {!showResolveForm ? (
        <button
          onClick={() => setShowResolveForm(true)}
          className="btn-primary w-full"
        >
          ⚖️ Résoudre le litige
        </button>
      ) : (
        <div className="space-y-3">
          <div>
            <label className="label">Code de résolution</label>
            <select
              className="input text-sm"
              value={resolutionCode}
              onChange={(e) => setResolutionCode(e.target.value)}
            >
              <option value="validated">Validé — le paiement est confirmé</option>
              <option value="rejected">Rejeté — le paiement est rejeté</option>
              <option value="suspended">Suspendre le receveur</option>
              <option value="complaint_filed">Plainte officielle déposée</option>
              <option value="closed_no_action">Clôture sans action</option>
              <option value="refund_not_applicable">Non applicable</option>
            </select>
          </div>

          <div>
            <label className="label">Décision (motif)</label>
            <textarea
              rows={3}
              className="input text-sm"
              placeholder="Expliquez la décision..."
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
            />
          </div>

          {/* Avertissement */}
          <label className="flex items-start gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={issueWarning}
              onChange={(e) => setIssueWarning(e.target.checked)}
              className="mt-1"
            />
            <span>Émettre un avertissement au receveur (3 → suspension auto)</span>
          </label>

          {issueWarning && (
            <input
              type="text"
              className="input text-sm"
              placeholder="Motif de l'avertissement"
              value={warningReason}
              onChange={(e) => setWarningReason(e.target.value)}
            />
          )}

          {/* Suspension */}
          <label className="flex items-start gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={suspendReceiver}
              onChange={(e) => setSuspendReceiver(e.target.checked)}
              className="mt-1"
            />
            <span>Suspendre immédiatement le receveur</span>
          </label>

          <div className="flex gap-2 pt-2">
            <button
              onClick={() => {
                setShowResolveForm(false);
                setError(null);
              }}
              disabled={loading !== null}
              className="btn-ghost flex-1 text-sm"
            >
              Annuler
            </button>
            <button
              onClick={submitDecision}
              disabled={loading !== null}
              className="btn-primary flex-1 text-sm"
            >
              {loading === 'resolve' ? 'Résolution...' : 'Confirmer'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
    }
