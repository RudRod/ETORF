import Link from 'next/link';

export default function GuidePage() {
  return (
    <div className="min-h-screen bg-etorf-neutral-50">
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

      <main className="container-page py-12 max-w-3xl">
        <div className="text-center mb-10">
          <div className="text-5xl mb-4">📖</div>
          <h1 className="text-3xl font-bold text-etorf-neutral-900 mb-2">
            Guide ETORF complet
          </h1>
          <p className="text-etorf-neutral-600">
            Tous les cas d'utilisation, expliqués pas à pas
          </p>
        </div>

        <div className="card p-8 mb-6 text-center border-2 border-etorf-primary/30 bg-etorf-primary/5">
          <h2 className="text-xl font-semibold text-etorf-neutral-900 mb-4">
            Télécharger le guide PDF
          </h2>
          <p className="text-sm text-etorf-neutral-600 mb-6">
            Version complète · ~20 pages · Tous les cas d'utilisation détaillés
          </p>
          <a
            href="/guide-etorf.pdf"
            className="btn-primary text-base px-8 py-3 inline-flex"
            download
          >
            📥 Télécharger le PDF
          </a>
        </div>

        <div className="card p-6 mb-6">
          <h2 className="font-semibold text-etorf-neutral-900 mb-4">
            Ce que contient le guide
          </h2>
          <ul className="space-y-2 text-sm text-etorf-neutral-700">
            <li>📌 Introduction — à quoi sert ETORF</li>
            <li>👥 Les 6 profils utilisateurs</li>
            <li>💰 Cas 1 — Paiement classique</li>
            <li>📦 Cas 2 — Livraison manuelle</li>
            <li>🏢 Cas 3 — Payout (rémunération)</li>
            <li>⚖️ Cas 4 — Litiges (3 cas)</li>
            <li>📱 Cas 5 — Application Android</li>
            <li>📈 Cas 6 — Licences et paliers</li>
            <li>🔒 Cas 7 — Sécurité</li>
            <li>📊 Cas 8 — Rapports et exports</li>
            <li>💱 Cas 9 — Multi-devises</li>
            <li>🔌 Cas 10 — API développeurs</li>
            <li>❓ FAQ</li>
            <li>📚 Glossaire</li>
          </ul>
        </div>

        <div className="alert-info text-sm mb-6">
          <strong>ℹ️ Version en ligne</strong>
          <p className="mt-1">
            Vous pouvez aussi consulter la version markdown sur{' '}
            <a
              href="/guide-etorf.md"
              target="_blank"
              rel="noopener noreferrer"
              className="text-etorf-primary hover:underline"
            >
              /guide-etorf.md
            </a>
          </p>
        </div>

        <p className="text-center text-xs text-etorf-neutral-400 mt-8">
          © 2026 ETORF, filiale de Nour Enterprises BJ
        </p>
      </main>
    </div>
  );
}
