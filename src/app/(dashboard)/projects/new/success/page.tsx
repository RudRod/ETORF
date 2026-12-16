'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type SuccessData = {
  project: {
    id: string;
    name: string;
    public_key: string;
    status: string;
  };
  secret_key: string;
};

export default function ProjectSuccessPage() {
  const router = useRouter();
  const [data, setData] = useState<SuccessData | null>(null);
  const [copied, setCopied] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    const raw = sessionStorage.getItem('etorf_project_success');
    if (!raw) {
      router.replace('/dashboard');
      return;
    }
    try {
      setData(JSON.parse(raw));
    } catch {
      router.replace('/dashboard');
    }
  }, [router]);

  const handleCopy = async () => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.secret_key);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback : sélection manuelle
    }
  };

  const handleLeave = () => {
    sessionStorage.removeItem('etorf_project_success');
    router.push('/dashboard');
    router.refresh();
  };

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-etorf-neutral-500">Chargement...</p>
      </div>
    );
  }

  return (
    <div className="container-page py-10 max-w-2xl">
      <div className="card p-8">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 text-green-700 text-3xl mb-4">
            ✅
          </div>
          <h1 className="text-2xl font-bold text-etorf-neutral-900">
            Projet créé !
          </h1>
          <p className="text-etorf-neutral-600 mt-2">
            {data.project.name}
          </p>
          <span className="badge badge-warning mt-3 inline-flex">
            En attente de validation admin
          </span>
        </div>

        <div className="alert-warning mb-6">
          <strong>⚠️ Important :</strong> votre clé secrète ci-dessous
          ne sera <strong>plus jamais affichée</strong>. Copiez-la maintenant
          et conservez-la en sécurité.
        </div>

        <div className="mb-6">
          <label className="label">Clé publique (visible)</label>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={data.project.public_key}
              className="input font-mono text-xs"
            />
          </div>
        </div>

        <div className="mb-6">
          <label className="label text-etorf-danger">
            Clé secrète (à conserver précieusement)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={data.secret_key}
              className="input font-mono text-xs bg-etorf-danger/5 border-etorf-danger/30"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="btn-secondary whitespace-nowrap"
            >
              {copied ? '✅ Copié' : 'Copier'}
            </button>
          </div>
          <p className="text-xs text-etorf-neutral-500 mt-2">
            Cette clé permet d'intégrer ETORF sur votre site et de signer
            vos webhooks. Ne la partagez jamais publiquement.
          </p>
        </div>

        <label className="flex items-start gap-3 cursor-pointer p-4 border rounded-lg mb-6 hover:bg-etorf-neutral-50">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
            className="mt-1"
          />
          <span className="text-sm text-etorf-neutral-700">
            Je confirme avoir copié ma clé secrète et compris qu'elle ne sera
            plus jamais affichée.
          </span>
        </label>

        <button
          type="button"
          onClick={handleLeave}
          disabled={!acknowledged}
          className="btn-primary w-full"
        >
          J'ai terminé — retour au tableau de bord
        </button>

        <p className="text-center text-xs text-etorf-neutral-400 mt-4">
          <Link href="/dashboard" className="hover:underline">
            Retourner au tableau de bord sans confirmer
          </Link>
        </p>
      </div>
    </div>
  );
        }
