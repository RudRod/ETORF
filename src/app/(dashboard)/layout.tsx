import Link from 'next/link';
import Image from 'next/image';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-etorf-neutral-50">
      <header className="bg-white border-b border-etorf-neutral-200 sticky top-0 z-10">
        <div className="container-page py-4 flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-2">
            <span className="text-xl font-bold text-etorf-primary">ETORF</span>
          </Link>
          
          <nav className="flex items-center gap-6 text-sm font-medium text-etorf-neutral-600">
            <Link href="/dashboard" className="hover:text-etorf-primary">Tableau de bord</Link>
            <Link href="/projects" className="hover:text-etorf-primary">Projets</Link>
            <Link href="/login" className="text-etorf-danger hover:underline">Déconnexion</Link>
          </nav>
        </div>
      </header>
      
      <main>{children}</main>
    </div>
  );
}
