import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import SettingsClient from './SettingsClient';

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient() as any;

  // Récupérer le compte
  const { data: account } = await admin
    .from('accounts')
    .select('id, email, full_name, phone, role, status, created_at, email_verified_at')
    .eq('email', user.email)
    .single();

  if (!account) redirect('/login');

  // Récupérer les receivers (pour afficher les clés API)
  const { data: receivers } = await admin
    .from('fund_receivers')
    .select('id, kind, display_name, public_key, status')
    .eq('account_id', account.id);

  return (
    <div className="container-page py-10 max-w-3xl">
      <Link
        href="/dashboard"
        className="text-sm text-etorf-primary hover:underline mb-4 inline-block"
      >
        ← Retour au tableau de bord
      </Link>

      <div className="mb-8">
        <h1 className="text-2xl font-bold text-etorf-neutral-900">
          ⚙️ Paramètres
        </h1>
        <p className="text-etorf-neutral-500 mt-1">
          Gérez votre profil, votre mot de passe et vos clés API
        </p>
      </div>

      <SettingsClient
        account={account}
        receivers={receivers || []}
      />
    </div>
  );
}
