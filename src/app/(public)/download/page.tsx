'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type Release = {
  versionCode: number;
  versionName: string;
  apkUrl: string;
  sha256: string;
  releaseNotes: string;
  publishedAt: string;
};

export default function DownloadPage() {
  const [release, setRelease] = useState<Release | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/android/latest');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Impossible de charger la version');
        setRelease(data.data.release);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="min-h-screen bg-etorf-neutral-50">
      {/* Header */}
      <header className="bg-white border-b border-etorf-neutral-200">
        <div className="container-page py-4 flex items-center justify-between">
          <Link href="/" className="text-2xl font-bold text-etorf-primary">
            ETORF
          </Link>
          <Link href="/" className="text-sm text-etorf-neutral-600 hover:text-etorf-primary">
            ← Retour à l'accueil
          </Link>
        </div>
      </header>

      <main className="container-page py-12 max-w-2xl">
        <div className="text-center mb-10">
          <div className="text-5xl mb-4">📱</div>
          <h1 className="text-3xl font-bold text-etorf-neutral-900 mb-2">
            Application Android ETORF
          </h1>
          <p className="text-etorf-neutral-600">
            Lecture automatique des SMS de paiement. Fonctionne hors ligne.
            Mises à jour automatiques.
          </p>
        </div>

        {loading && (
          <div className="card p-8 text-center">
            <div className="animate-pulse">Chargement de la dernière version...</div>
          </div>
        )}

        {error && (
          <div className="card p-8 text-center border-red-200">
            <div className="text-4xl mb-3">⚠️</div>
            <p className="text-etorf-neutral-700 mb-2">
              Impossible de charger la version
            </p>
            <p className="text-sm text-etorf-neutral-500">{error}</p>
            <a
              href="https://github.com/RudRod/ETORF-Android/releases/latest"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary mt-4 inline-flex"
            >
              Voir sur GitHub →
            </a>
          </div>
        )}

        {release && (
          <>
            {/* Bloc téléchargement */}
            <div className="card p-8 mb-6 text-center border-2 border-etorf-primary/30 bg-etorf-primary/5">
              <div className="text-sm font-mono text-etorf-primary mb-2">
                Version {release.versionName} (build {release.versionCode})
              </div>

              {release.apkUrl ? (
                <a
                  href={release.apkUrl}
                  className="btn-primary text-base px-8 py-3 inline-flex"
                  download
                >
                  📥 Télécharger l'APK
                </a>
              ) : (
                <div className="text-sm text-etorf-neutral-500">
                  Aucun APK disponible pour le moment.
                </div>
              )}

              {release.sha256 && (
                <div className="mt-4 text-xs">
                  <p className="text-etorf-neutral-500 mb-1">
                    SHA-256 (vérification) :
                  </p>
                  <code className="block bg-white border rounded p-2 text-xs break-all font-mono">
                    {release.sha256}
                  </code>
                </div>
              )}
            </div>

            {/* Instructions 3 étapes */}
            <div className="card p-6 mb-6">
              <h2 className="font-semibold text-etorf-neutral-900 mb-4">
                Installation en 3 étapes
              </h2>
              <ol className="space-y-3 text-sm">
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-etorf-primary text-white text-xs flex items-center justify-center font-bold">1</span>
                  <div>
                    <strong>Activez "Sources inconnues"</strong>
                    <p className="text-etorf-neutral-600 mt-1">
                      Dans Paramètres → Sécurité → Installation d'applications inconnues.
                      Autorisez votre navigateur.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-etorf-primary text-white text-xs flex items-center justify-center font-bold">2</span>
                  <div>
                    <strong>Ignorez l'avertissement Play Protect</strong>
                    <p className="text-etorf-neutral-600 mt-1">
                      L'app est signée mais pas encore distribuée via le Play Store.
                      Cliquez sur "Installer quand même".
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-etorf-primary text-white text-xs flex items-center justify-center font-bold">3</span>
                  <div>
                    <strong>Ouvrez l'app et connectez-vous</strong>
                    <p className="text-etorf-neutral-600 mt-1">
                      Utilisez les mêmes identifiants que sur etorf.vercel.app.
                      Autorisez la lecture des SMS quand demandé.
                    </p>
                  </div>
                </li>
              </ol>
            </div>

            {/* Notes de version */}
            {release.releaseNotes && (
              <div className="card p-6 mb-6">
                <h2 className="font-semibold text-etorf-neutral-900 mb-3">
                  Nouveautés de cette version
                </h2>
                <p className="text-sm text-etorf-neutral-600 whitespace-pre-line">
                  {release.releaseNotes}
                </p>
              </div>
            )}

            {/* Publication */}
            {release.publishedAt && (
              <p className="text-center text-xs text-etorf-neutral-500 mb-6">
                Publiée le{' '}
                {new Date(release.publishedAt).toLocaleDateString('fr-FR', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            )}
          </>
        )}

        {/* Alternative PWA */}
        <div className="card p-6 mb-6">
          <h2 className="font-semibold text-etorf-neutral-900 mb-2">
            Pas envie d'installer une APK ?
          </h2>
          <p className="text-sm text-etorf-neutral-600 mb-4">
            Vous pouvez utiliser ETORF directement depuis votre navigateur mobile
            en installant la <strong>PWA</strong> (Progressive Web App). 
            Fonctionne sur iPhone et Android.
          </p>
          <Link
            href="/dashboard"
            className="btn-secondary text-sm"
          >
            Utiliser la PWA →
          </Link>
        </div>

        {/* Avertissement */}
        <div className="alert-info text-sm mb-6">
          <strong>🔒 Sécurité</strong>
          <p className="mt-1">
            ETORF ne demande jamais votre PIN Mobile Money.
            L'app lit uniquement les SMS de réception des opérateurs.
            Aucune donnée n'est envoyée sans votre consentement.
          </p>
        </div>

        <p className="text-center text-xs text-etorf-neutral-400 mt-8">
          © 2026 ETORF, filiale de Nour Enterprises BJ
        </p>
      </main>
    </div>
  );
            }
