'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Project = {
  id: string;
  name: string;
  type: string;
  webhook_url: string | null;
  public_key: string;
  secret_key_prefix: string;
  status: string;
};

export default function ProjectSettingsClient({
  project,
  receiverId,
}: {
  project: Project;
  receiverId: string | null;
}) {
  const router = useRouter();

  const [webhookUrl, setWebhookUrl] = useState(project.webhook_url || '');
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [webhookMsg, setWebhookMsg] = useState<string | null>(null);
  const [webhookErr, setWebhookErr] = useState<string | null>(null);

  const saveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWebhook(true);
    setWebhookMsg(null);
    setWebhookErr(null);

    try {
      if (webhookUrl && !webhookUrl.startsWith('https://')) {
        throw new Error('Le webhook doit utiliser HTTPS');
      }

      const res = await fetch('/api/webhooks/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: project.id,
          webhook_url: webhookUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');

      setWebhookMsg('URL de webhook enregistrée ✓');
      router.refresh();
    } catch (err: any) {
      setWebhookErr(err.message);
    } finally {
      setSavingWebhook(false);
    }
  };

  const deleteWebhook = async () => {
    if (!confirm('Supprimer l\'URL de webhook ? Les notifications automatiques seront désactivées.')) {
      return;
    }

    setSavingWebhook(true);
    setWebhookMsg(null);
    setWebhookErr(null);

    try {
      const res = await fetch('/api/webhooks/register', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project_id: project.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');

      setWebhookUrl('');
      setWebhookMsg('Webhook supprimé ✓');
      router.refresh();
    } catch (err: any) {
      setWebhookErr(err.message);
    } finally {
      setSavingWebhook(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* WEBHOOK */}
      <div className="card p-6">
        <h2 className="font-semibold text-etorf-neutral-900 mb-2">
          🔔 Webhook de déblocage
        </h2>
        <p className="text-sm text-etorf-neutral-600 mb-4">
          ETORF envoie une requête POST signée (HMAC-SHA256) à cette URL
          à chaque fois qu'un paiement est validé sur votre projet.
          Vous pouvez ainsi débloquer instantanément l'accès ou déclencher
          la livraison côté serveur.
        </p>

        {webhookMsg && (
          <div className="alert-success mb-4 text-sm">{webhookMsg}</div>
        )}
        {webhookErr && (
          <div className="alert-danger mb-4 text-sm">{webhookErr}</div>
        )}

        <form onSubmit={saveWebhook} className="space-y-4">
          <div>
            <label className="label">URL de webhook (HTTPS obligatoire)</label>
            <input
              type="url"
              className="input font-mono text-sm"
              placeholder="https://mon-site.com/api/etorf-webhook"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
            />
            <p className="text-xs text-etorf-neutral-500 mt-1">
              Doit commencer par <code>https://</code>
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={savingWebhook}
              className="btn-primary"
            >
              {savingWebhook ? 'Enregistrement...' : 'Enregistrer le webhook'}
            </button>
            {project.webhook_url && (
              <button
                type="button"
                onClick={deleteWebhook}
                disabled={savingWebhook}
                className="btn-danger"
              >
                Supprimer
              </button>
            )}
          </div>
        </form>

        <div className="mt-6 pt-4 border-t border-etorf-neutral-200">
          <p className="text-xs font-semibold text-etorf-neutral-700 mb-2">
            🔐 Vérification de la signature (côté développeur)
          </p>
          <pre className="bg-etorf-neutral-100 rounded p-3 text-xs font-mono overflow-x-auto">
{`// Node.js
const crypto = require('crypto');

const signature = req.headers['x-etorf-signature'];
const payload = JSON.stringify(req.body);

const expected = crypto
  .createHmac('sha256', SECRET_KEY_HASH)
  .update(payload)
  .digest('hex');

if (signature !== expected) {
  return res.status(401).send('Invalid signature');
}

// → Traiter le paiement`}
          </pre>
          <p className="text-xs text-etorf-neutral-500 mt-2">
            La clé HMAC est le <strong>SHA-256 de votre clé secrète</strong>.
            Le développeur qui connaît sa clé secrète peut calculer ce hash.
          </p>
        </div>
      </div>

      {/* CLÉS API */}
      <div className="card p-6">
        <h2 className="font-semibold text-etorf-neutral-900 mb-4">
          🔑 Clés API
        </h2>

        <div className="space-y-3 text-sm">
          <div>
            <p className="text-etorf-neutral-500 mb-1">Clé publique</p>
            <code className="block bg-etorf-neutral-100 rounded p-2 text-xs font-mono break-all">
              {project.public_key}
            </code>
          </div>

          <div>
            <p className="text-etorf-neutral-500 mb-1">
              Clé secrète (préfixe)
            </p>
            <code className="block bg-etorf-neutral-100 rounded p-2 text-xs font-mono">
              {project.secret_key_prefix}••••••••••••••••••••••••
            </code>
            <p className="text-xs text-etorf-neutral-500 mt-1">
              ⚠️ La clé secrète n'est affichée qu'une seule fois à la création
              du projet. Si vous l'avez perdue, contactez l'administration.
            </p>
          </div>
        </div>
      </div>

      {/* STATUT */}
      <div className="card p-6">
        <h2 className="font-semibold text-etorf-neutral-900 mb-3">
          📌 Statut du projet
        </h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-etorf-neutral-500">Type</span>
            <span className="font-medium capitalize">{project.type}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-etorf-neutral-500">Statut</span>
            <span className="font-medium capitalize">{project.status}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
