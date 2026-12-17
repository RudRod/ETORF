import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { LogoutButton } from '@/components/LogoutButton';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Vérifier le rôle admin
  const admin = createAdminClient() as any;
  const { data: account } = await admin
    .from('accounts')
    .select('role, full_name, email, status')
    .eq('email', user.email)
    .single();

  if (!account || account.role !== 'admin') {
    redirect('/dashboard');
  }

  return (
    <div className="min-h-screen bg-etorf-neutral-50">
      {/* Header admin */}
      <header className="bg-etorf-neutral-900 text-white sticky top-0 z-50">
        <div className="container-page py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="text-xl font-bold">
              ETORF <span className="text-etorf-accent text-xs font-normal">ADMIN</span>
            </Link>
            <span className="text-xs text-etorf-neutral-400 hidden sm:inline">
              {account.full_name || account.email}
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/dashboard" className="text-etorf-neutral-300 hover:text-white">
              ← Dashboard
            </Link>
            <LogoutButton />
          </div>
        </div>

        {/* Navigation admin */}
        <nav className="border-t border-etorf-neutral-800">
          <div className="container-page flex overflow-x-auto">
            <AdminNavLink href="/admin" label="Tableau de bord" />
            <AdminNavLink href="/admin/queue" label="À traiter" />
            <AdminNavLink href="/admin/kyc" label="KYC" />
            <AdminNavLink href="/admin/disputes" label="Litiges" />
            <AdminNavLink href="/admin/licenses" label="Licences" />
            <AdminNavLink href="/admin/billing" label="Facturation" />
          </div>
        </nav>
      </header>

      <main>{children}</main>
    </div>
  );
}

function AdminNavLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="whitespace-nowrap px-4 py-3 text-sm font-medium text-etorf-neutral-300 hover:text-white hover:bg-etorf-neutral-800 transition-colors"
    >
      {label}
    </Link>
  );
}
