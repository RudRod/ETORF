import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import ReportGenerator from './ReportGenerator';

export default async function ProjectReportsPage({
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

  // Récupérer le receiver associé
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
          <div className="text-5xl mb-4">📊</div>
          <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
            Aucun receiver associé
          </h3>
          <p className="text-etorf-neutral-500">
            Ce projet n'a pas encore de receiver actif. Contactez l'administration.
          </p>
        </div>
      </div>
    );
  }

  // Récupérer les rapports récents
  const { data: reports } = await admin
    .from('report_jobs')
    .select(
      'id, frequency, period_start, period_end, status, created_at, ready_at, storage_path'
    )
    .eq('receiver_id', receiver.id)
    .order('created_at', { ascending: false })
    .limit(20);

  return (
    <div className="container-page py-10">
      <Link
        href="/dashboard"
        className="text-sm text-etorf-primary hover:underline mb-4 inline-block"
      >
        ← Retour au tableau de bord
      </Link>

      <div className="mb-8">
        <h1 className="text-2xl font-bold text-etorf-neutral-900">
          📊 Rapports
        </h1>
        <p className="text-etorf-neutral-500 mt-1">
          {project.name} — Générez et téléchargez vos rapports PDF
        </p>
      </div>

      <div className="max-w-3xl">
        <ReportGenerator receiverId={receiver.id} />

        {/* Historique */}
        <div className="mt-8">
          <h2 className="text-lg font-semibold text-etorf-neutral-900 mb-4">
            Rapports récents
          </h2>
          {!reports || reports.length === 0 ? (
            <div className="card p-8 text-center text-etorf-neutral-500">
              Aucun rapport généré pour le moment
            </div>
          ) : (
            <div className="space-y-2">
              {reports.map((r: any) => (
                <div
                  key={r.id}
                  className="card p-4 flex justify-between items-center"
                >
                  <div>
                    <p className="font-medium text-etorf-neutral-900">
                      Rapport {frequencyLabel(r.frequency)}
                    </p>
                    <p className="text-xs text-etorf-neutral-500">
                      {new Date(r.period_start).toLocaleDateString('fr-FR')} →{' '}
                      {new Date(r.period_end).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`badge text-xs ${
                        r.status === 'ready'
                          ? 'badge-success'
                          : r.status === 'failed'
                          ? 'badge-danger'
                          : 'badge-warning'
                      }`}
                    >
                      {r.status}
                    </span>
                    {r.status === 'ready' && r.storage_path && (
                      <a
                        href={`/api/reports/${r.id}/download`}
                        className="btn-ghost text-xs"
                      >
                        📥 Télécharger
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function frequencyLabel(freq: string): string {
  switch (freq) {
    case 'daily':
      return 'journalier';
    case 'weekly':
      return 'hebdomadaire';
    case 'monthly':
      return 'mensuel';
    case 'on_demand':
      return 'à la demande';
    default:
      return freq;
  }
}
