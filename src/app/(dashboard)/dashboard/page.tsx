import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';

export default async function DashboardPage() {
  const supabase = await createClient();

  // 1. Vérification de la session
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    redirect('/login');
  }

  // 2. Récupération des infos du compte (rôle, nom, etc.)
  const { data: account } = await (supabase as any)
    .from('accounts')
    .select('full_name, role, status')
    .eq('email', user.email)
    .single();

  // 3. Récupération des projets de l'utilisateur
  const { data: projects } = await (supabase as any)
    .from('projects')
    .select('id, name, type, status, public_key, created_at')
    .eq('account_id', user.id)
    .order('created_at', { ascending: false });

  return (
    <div className="container-page py-10">
      {/* En-tête de bienvenue */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-etorf-neutral-900">
          Bonjour, {account?.full_name || 'Utilisateur'} 👋
        </h1>
        <p className="text-etorf-neutral-500 mt-1">
          Rôle : <span className="font-medium capitalize">{account?.role}</span> — 
          Statut du compte : <span className="font-medium">{account?.status === 'pending' ? 'En attente de validation' : 'Actif'}</span>
        </p>
      </div>

      {/* Bandeau d'alerte si compte en attente */}
      {account?.status === 'pending' && (
        <div className="alert-warning mb-8">
          Votre compte est en cours de vérification par un administrateur. 
          Vous pourrez créer des projets dès qu'il sera validé.
        </div>
      )}

      {/* Bouton d'action principal */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold text-etorf-neutral-800">Mes projets</h2>
        <Link href="/projects/new" className="btn-primary">
          + Nouveau projet
        </Link>
      </div>

      {/* Liste des projets */}
      {!projects || projects.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-5xl mb-4">📦</div>
          <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
            Aucun projet pour le moment
          </h3>
          <p className="text-etorf-neutral-500 mb-6">
            Créez votre premier projet pour obtenir vos clés d'API et commencer à recevoir des paiements.
          </p>
          <Link href="/projects/new" className="btn-primary">
            Créer mon premier projet
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project: any) => (
            <div key={project.id} className="card-hover p-6">
              <div className="flex justify-between items-start mb-4">
                <h3 className="font-semibold text-etorf-neutral-900">{project.name}</h3>
                <span className={`badge ${
                  project.status === 'active' ? 'badge-success' : 
                  project.status === 'pending_review' ? 'badge-warning' : 'badge-neutral'
                }`}>
                  {project.status === 'active' ? 'Actif' : 
                   project.status === 'pending_review' ? 'En attente' : 'Suspendu'}
                </span>
              </div>
              <p className="text-sm text-etorf-neutral-500 mb-4 capitalize">
                Type : {project.type}
              </p>
              <div className="text-xs text-etorf-neutral-400 font-mono bg-etorf-neutral-100 rounded p-2 truncate">
                {project.public_key}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
