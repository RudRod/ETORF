import Link from 'next/link';
import { LogoutButton } from '@/components/LogoutButton';
import { NotificationBell } from '@/components/NotificationBell';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-etorf-neutral-50">
      <header className="bg-white border-b border-etorf-neutral-200 sticky top-0 z-10">
        <div className="container-page py-4 flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-2">
            <span className="text-xl font-bold text-etorf-primary">ETORF</span>
          </Link>

          <nav className="flex items-center gap-3 text-sm font-medium text-etorf-neutral-600">
            <Link href="/dashboard" className="hover:text-etorf-primary hidden sm:inline">
              Tableau de bord
            </Link>
            <Link href="/payments" className="hover:text-etorf-primary hidden sm:inline">
              Paiements
            </Link>
            <Link href="/settings" className="hover:text-etorf-primary hidden sm:inline">
              Paramètres
            </Link>
            <Link
              href="/download"
              className="hover:text-etorf-primary hidden md:inline-flex items-center gap-1"
              title="Application Android"
            >
              📱 App
            </Link>
            <NotificationBell />
            <LogoutButton />
          </nav>
        </div>
      </header>

      <main>{children}</main>
    </div>
  );
}
