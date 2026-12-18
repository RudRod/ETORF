import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import ExportPanel from './ExportPanel';

export default async function ProjectExportPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient() as any;

  // Vérifier que le projet appartient au user
  const { data: project } = await admin
    .from('projects')
    .select('id, name, account_id, type')
    .eq('id', params.id)
    .single();

  if (!project || project.account_id !== user.id) {
    notFound();
  }

  // Récupérer le receiver
  const { data: receiver } = await admin
    .from('fund_receivers')
    .select('id, display_name')
    .eq('project_id', params.id)
    .single();

  if (!receiver) {
    return (
      <div className="container-page py-10 max-w-2xl">
        <Link href="/dashboard" className="text-sm text-etorf-primary hover:underline mb-4 inline-block">
          ← Retour au tableau de bord
        </Link>
        <div className="card p-8 text-center">
          <div className="text-5xl mb-4">📤</div>
          <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
            Aucun receiver associé
          </h3>
          <p className="text-etorf-neutral-500">
            Contactez l'administration pour activer l'export de données.
          </p>
        </div>
      </div>
    );
  }

  // Compter les données disponibles pour info
  const [txCount, receiptCount, smsCount, disputeCount] = await Promise.all([
    admin
      .from('payment_requests')
      .select('*', { count: 'exact', head: true })
      .eq('receiver_id', receiver.id),
    admin
      .from('receipts')
      .select('*', { count: 'exact', head: true })
      .eq('receiver_id', receiver.id),
    admin
      .from('sms_events')
      .select('*', { count: 'exact', head: true })
      .eq('receiver_id', receiver.id)
      .is('purged_at', null),
    admin
      .from('disputes')
      .select('*', { count: 'exact', head: true })
      .eq('receiver_id', receiver.id),
  ]);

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
          📤 Export de données
        </h1>
        <p className="text-etorf-neutral-500 mt-1">
          {project.name} — Téléchargez vos données ou purgez les SMS
        </p>
      </div>

      {/* Compteurs */}
      <div className="grid gap-4 md:grid-cols-4 mb-6">
        <div className="card p-4 text-center">
          <p className="text-2xl font-bold text-etorf-primary">
            {txCount.count || 0}
          </p>
          <p className="text-xs text-etorf-neutral-500">Transactions</p>
        </div>
        <div className="card p-4 text-center">
          <p className="text-2xl font-bold text-etorf-primary">
            {receiptCount.count || 0}
          </p>
          <p className="text-xs text-etorf-neutral-500">Reçus</p>
        </div>
        <div className="card p-4 text-center">
          <p className="text-2xl font-bold text-etorf-primary">
            {smsCount.count || 0}
          </p>
          <p className="text-xs text-etorf-neutral-500">SMS non purgés</p>
        </div>
        <div className="card p-4 text-center">
          <p className="text-2xl font-bold text-etorf-primary">
            {disputeCount.count || 0}
          </p>
          <p className="text-xs text-etorf-neutral-500">Litiges</p>
        </div>
      </div>

      <ExportPanel receiverId={receiver.id} smsCount={smsCount.count || 0} />
    </div>
  );
            }
