import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';

export default async function AdminKycPage() {
  const supabase = createAdminClient() as any;

  // 1. Récupérer tous les dossiers KYC en attente
  const { data: documents } = await supabase
    .from('kyc_documents')
    .select(
      `id, doc_type, storage_path, review_status, created_at,
       project_id, freelance_id, account_id,
       projects(id, name, type, site_url, account_id),
       freelance_sellers(id, display_name, social_url, account_id),
       accounts:account_id(email, full_name, phone)`
    )
    .eq('review_status', 'pending')
    .order('created_at', { ascending: true })
    .limit(100);

  const list = documents || [];

  // 2. Générer les URLs signées pour les pièces (15 min)
  const docsWithSignedUrls = await Promise.all(
    list.map(async (doc: any) => {
      let signedUrl = null;
      try {
        const { data: urlData } = await supabase.storage
          .from('kyc')
          .createSignedUrl(doc.storage_path, 15 * 60); // 15 minutes
        signedUrl = urlData?.signedUrl || null;
      } catch (err) {
        console.error('Erreur signed URL KYC:', err);
      }
      return { ...doc, signed_url: signedUrl };
    })
  );

  return (
    <div className="container-page py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-etorf-neutral-900">
          🆔 Validation KYC
        </h1>
        <p className="text-etorf-neutral-500 mt-1">
          {list.length} dossier{list.length > 1 ? 's' : ''} en attente de vérification
        </p>
      </div>

      {list.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-5xl mb-4">✅</div>
          <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
            Aucun dossier KYC en attente
          </h3>
          <p className="text-etorf-neutral-500">
            Tous les dossiers ont été traités.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {docsWithSignedUrls.map((doc: any) => {
            const isProject = !!doc.project_id;
            const isFreelance = !!doc.freelance_id;
            const entity = isProject ? doc.projects : doc.freelance_sellers;
            const entityName = isProject
              ? entity?.name
              : entity?.display_name;

            return (
              <div key={doc.id} className="card p-6">
                <div className="grid gap-6 md:grid-cols-3">
                  {/* Colonne 1 : pièce d'identité */}
                  <div className="md:col-span-1">
                    <p className="text-xs font-semibold uppercase text-etorf-neutral-500 mb-2">
                      Pièce d'identité ({doc.doc_type})
                    </p>
                    {doc.signed_url ? (
                      <a
                        href={doc.signed_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block"
                      >
                        <img
                          src={doc.signed_url}
                          alt="Pièce d'identité"
                          className="rounded border max-h-64 object-contain bg-etorf-neutral-100"
                        />
                      </a>
                    ) : (
                      <div className="p-4 bg-etorf-neutral-100 rounded text-xs text-etorf-neutral-500">
                        Impossible de charger la pièce
                      </div>
                    )}
                  </div>

                  {/* Colonne 2 : infos du demandeur */}
                  <div className="md:col-span-2">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="badge badge-warning text-xs">
                            En attente
                          </span>
                          {isProject && (
                            <span className="badge badge-neutral text-xs capitalize">
                              {entity?.type}
                            </span>
                          )}
                          {isFreelance && (
                            <span className="badge badge-neutral text-xs">
                              Freelance
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg font-semibold text-etorf-neutral-900">
                          {entityName || 'Entité inconnue'}
                        </h3>
                        <p className="text-sm text-etorf-neutral-500">
                          {doc.accounts?.full_name} · {doc.accounts?.email}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 text-sm">
                      {entity?.site_url && (
                        <div className="flex gap-2">
                          <span className="text-etorf-neutral-500 min-w-[80px]">
                            Site :
                          </span>
                          <a
                            href={entity.site_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-etorf-primary hover:underline break-all"
                          >
                            {entity.site_url}
                          </a>
                        </div>
                      )}
                      {entity?.social_url && (
                        <div className="flex gap-2">
                          <span className="text-etorf-neutral-500 min-w-[80px]">
                            Réseau social :
                          </span>
                          <a
                            href={entity.social_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-etorf-primary hover:underline break-all"
                          >
                            {entity.social_url}
                          </a>
                        </div>
                      )}
                      {doc.accounts?.phone && (
                        <div className="flex gap-2">
                          <span className="text-etorf-neutral-500 min-w-[80px]">
                            Téléphone :
                          </span>
                          <span>{doc.accounts.phone}</span>
                        </div>
                      )}
                      <div className="flex gap-2">
                        <span className="text-etorf-neutral-500 min-w-[80px]">
                          Déposé le :
                        </span>
                        <span>
                          {new Date(doc.created_at).toLocaleString('fr-FR')}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 mt-6 pt-4 border-t border-etorf-neutral-200">
                      <Link
                        href={`/admin/kyc/${doc.id}`}
                        className="btn-primary text-sm"
                      >
                        Examiner le dossier
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
