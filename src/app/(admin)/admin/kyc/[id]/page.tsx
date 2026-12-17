import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import KycReviewActions from './KycReviewActions';

export default async function AdminKycDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = createAdminClient() as any;

  // 1. Récupérer le dossier KYC
  const { data: doc, error } = await supabase
    .from('kyc_documents')
    .select(
      `id, doc_type, storage_path, file_mime, file_size_bytes, review_status,
       reviewed_at, reviewed_by, rejection_reason, expires_at, created_at,
       project_id, freelance_id, account_id,
       projects(id, name, type, status, site_url, description, emergency_phone,
         parent_marketplace_id, created_at),
       freelance_sellers(id, display_name, bio, social_url, social_platform, slug, emergency_phone, status),
       accounts:account_id(email, full_name, phone, role, status, created_at)`
    )
    .eq('id', params.id)
    .single();

  if (error || !doc) {
    notFound();
  }

  const isProject = !!doc.project_id;
  const isFreelance = !!doc.freelance_id;
  const entity = isProject ? doc.projects : doc.freelance_sellers;
  const entityName = isProject ? entity?.name : entity?.display_name;

  // 2. Générer l'URL signée (30 min pour laisser le temps d'examiner)
  let signedUrl = null;
  try {
    const { data: urlData } = await supabase.storage
      .from('kyc')
      .createSignedUrl(doc.storage_path, 30 * 60);
    signedUrl = urlData?.signedUrl || null;
  } catch (err) {
    console.error('Erreur signed URL:', err);
  }

  return (
    <div className="container-page py-10 max-w-5xl">
      <Link
        href="/admin/kyc"
        className="text-sm text-etorf-primary hover:underline mb-4 inline-block"
      >
        ← Retour aux dossiers KYC
      </Link>

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-etorf-neutral-900">
          Dossier KYC — {entityName}
        </h1>
        <p className="text-etorf-neutral-500 mt-1">
          Déposé le {new Date(doc.created_at).toLocaleString('fr-FR')}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Pièce d'identité */}
        <div className="card p-6">
          <h2 className="font-semibold text-etorf-neutral-900 mb-3">
            Pièce d'identité ({doc.doc_type})
          </h2>
          {signedUrl ? (
            <a
              href={signedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              <img
                src={signedUrl}
                alt="Pièce d'identité"
                className="w-full rounded border object-contain bg-etorf-neutral-100 max-h-[500px]"
              />
            </a>
          ) : (
            <div className="p-4 bg-etorf-neutral-100 rounded text-xs text-etorf-neutral-500">
              Impossible de charger la pièce
            </div>
          )}
          <p className="text-xs text-etorf-neutral-500 mt-3">
            🔒 Lien signé valide 30 minutes — accès strictement administrateur.
          </p>
        </div>

        {/* Infos du demandeur */}
        <div className="space-y-4">
          {/* Entité */}
          <div className="card p-6">
            <h2 className="font-semibold text-etorf-neutral-900 mb-3">
              {isProject ? 'Projet' : 'Freelance'}
            </h2>
            <div className="space-y-2 text-sm">
              <InfoRow label="Nom" value={entityName} />
              {isProject && entity?.type && (
                <InfoRow label="Type" value={entity.type} />
              )}
              {isProject && entity?.site_url && (
                <InfoRow
                  label="Site"
                  value={
                    <a
                      href={entity.site_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-etorf-primary hover:underline break-all"
                    >
                      {entity.site_url}
                    </a>
                  }
                />
              )}
              {isFreelance && entity?.social_url && (
                <InfoRow
                  label="Réseau social"
                  value={
                    <a
                      href={entity.social_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-etorf-primary hover:underline break-all"
                    >
                      {entity.social_url}
                    </a>
                  }
                />
              )}
              {entity?.emergency_phone && (
                <InfoRow label="Tél. urgence" value={entity.emergency_phone} />
              )}
              {entity?.description && (
                <InfoRow label="Description" value={entity.description} />
              )}
              {entity?.bio && <InfoRow label="Bio" value={entity.bio} />}
              {isFreelance && entity?.slug && (
                <InfoRow label="Slug" value={`/f/${entity.slug}`} />
              )}
            </div>
          </div>

          {/* Compte */}
          <div className="card p-6">
            <h2 className="font-semibold text-etorf-neutral-900 mb-3">
              Compte
            </h2>
            <div className="space-y-2 text-sm">
              <InfoRow label="Nom complet" value={doc.accounts?.full_name} />
              <InfoRow label="Email" value={doc.accounts?.email} />
              <InfoRow label="Téléphone" value={doc.accounts?.phone || '—'} />
              <InfoRow label="Rôle" value={doc.accounts?.role} />
              <InfoRow
                label="Statut"
                value={
                  <span className={`badge ${
                    doc.accounts?.status === 'verified' ? 'badge-success' :
                    doc.accounts?.status === 'pending' ? 'badge-warning' :
                    'badge-neutral'
                  }`}>
                    {doc.accounts?.status}
                  </span>
                }
              />
            </div>
          </div>

          {/* Actions */}
          <div className="card p-6">
            <h2 className="font-semibold text-etorf-neutral-900 mb-3">
              Décision
            </h2>
            {doc.review_status === 'pending' ? (
              <KycReviewActions documentId={doc.id} />
            ) : (
              <div className="text-sm text-etorf-neutral-600">
                <p>
                  Ce dossier a déjà été traité :{' '}
                  <strong
                    className={
                      doc.review_status === 'approved'
                        ? 'text-green-700'
                        : 'text-red-700'
                    }
                  >
                    {doc.review_status === 'approved' ? '✅ Approuvé' : '❌ Rejeté'}
                  </strong>
                </p>
                {doc.rejection_reason && (
                  <p className="mt-2 text-red-700">
                    Motif : {doc.rejection_reason}
                  </p>
                )}
                {doc.reviewed_at && (
                  <p className="mt-1 text-xs text-etorf-neutral-500">
                    Le {new Date(doc.reviewed_at).toLocaleString('fr-FR')}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="text-etorf-neutral-500 min-w-[110px]">{label} :</span>
      <span className="text-etorf-neutral-900">{value || '—'}</span>
    </div>
  );
                }
