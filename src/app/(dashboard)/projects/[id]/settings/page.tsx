import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import ProjectSettingsClient from './ProjectSettingsClient';

export default async function ProjectSettingsPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient() as any;

  // Vérifier la propriété du projet
  const { data: project } = await admin
    .from('projects')
    .select('id, name, type, webhook_url, public_key, secret_key_prefix, status, account_id')
    .eq('id', params.id)
    .single();

  if (!project || project.account_id !== user.id) {
    notFound();
  }

  // Récupérer le receiver associé
  const { data: receiver } = await admin
    .from('fund_receivers')
    .select('id, display_name, status')
    .eq('project_id', params.id)
    .single();

  return (
    <div className="container-page py-10 max-w-3xl">
      <Link
        href={`/projects/${params.id}`}
        className="text-sm text-etorf-primary hover:underline mb-4 inline-block"
      >
        ← Retour au projet
      </Link>

      <div className="mb-8">
        <h1 className="text-2xl font-bold text-etorf-neutral-900">
          ⚙️ Paramètres du projet
        </h1>
        <p className="text-etorf-neutral-500 mt-1">{project.name}</p>
      </div>

      <ProjectSettingsClient
        project={{
          id: project.id,
          name: project.name,
          type: project.type,
          webhook_url: project.webhook_url,
          public_key: project.public_key,
          secret_key_prefix: project.secret_key_prefix,
          status: project.status,
        }}
        receiverId={receiver?.id || null}
      />
    </div>
  );
}
