import Image from 'next/image';

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="max-w-2xl text-center">
        <div className="mb-8 flex flex-col items-center">
          {/* On affiche le logo que tu as uploadé */}
          <div className="relative w-48 h-24 mb-4">
            <Image
              src="/logo_etorf.png"
              alt="Logo ETORF"
              fill
              className="object-contain"
              priority
            />
          </div>
          <p className="mt-2 text-sm font-medium uppercase tracking-widest text-etorf-neutral-500">
            Easy Traceability of Online Received Funds
          </p>
        </div>

        <p className="text-lg text-etorf-neutral-700">
          Traçabilité et suivi automatique de vos paiements mobiles reçus.
          Reçu certifié par code QR. N'encaisse aucun fonds.
        </p>

        <div className="mt-8 inline-flex items-center gap-2 rounded-lg bg-etorf-primary/10 px-4 py-2 text-sm font-medium text-etorf-primary">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-etorf-primary opacity-75"></span>
            <span className="relative inline-flex h-2 w-2 rounded-full bg-etorf-primary"></span>
          </span>
          Plateforme en construction
        </div>

        <p className="mt-12 text-xs text-etorf-neutral-400">
          © 2026 ETORF, filiale de Nour Enterprises BJ
        </p>
      </div>
    </main>
  );
}
