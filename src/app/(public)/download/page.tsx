import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import DownloadClient from './DownloadClient';

export default async function DownloadPage() {
  // 1. Vérifier la session
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?redirect=/download');
  }

  // 2. Vérifier le rôle
  const admin = createAdminClient() as any;
  const { data: account } = await admin
    .from('accounts')
    .select('role, status')
    .eq('email', user.email)
    .single();

  if (!account) {
    redirect('/login');
  }

  const allowedRoles = ['developer', 'marketplace', 'freelance', 'admin'];
  if (!allowedRoles.includes(account.role)) {
    redirect('/dashboard');
  }

  return <DownloadClient role={account.role} status={account.status} />;
}
