import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import DisputeAdminActions from './DisputeAdminActions';

export default async function AdminDisputeDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = createAdminClient() as any;

  // 1. Récupérer le litige complet
  const { data: dispute, error } = await supabase
    .from('disputes')
    .select(
      `*,
       payment_requests(
         id, reference, amount_expected, currency, status, created_at, submitted_at,
         validated_at, transaction_id, client_operator, client_email, client_phone,
         verification_details, delivery_confirmation_required, delivery_concluded_at,
         offers(name, delivery_type, delivery_mechanism, delivery_interval_hours),
         fund_receivers(id, display_name, emergency_phone, tier, status,
           accounts(email, full_name))
       ),
       payout_recipients(id, full_name, phone, operator, amount_expected, status,
         identity_document_path, balance_proof_path),
       dispute_events(id, actor, actor_id, event_type, payload, created_at),
       dispute_evidence(id, evidence_type, submitted_by, storage_path, consistency_check, submitted_at)`
    )
    .eq('id', params.id)
    .single();

  if (error || !dispute) {
    notFound();
  }

  const pr = (dispute as any).payment_requests;
  const receiver = pr?.fund_receivers;
  const offer = pr?.offers;
  const events = (dispute as any).dispute_events || [];
  const evidence = (dispute as any).dispute_evidence || [];

  // 2. Récupérer la dernière analyse IA
  const { data: lastAnalysis } = await supabase
    .from('dispute_events')
    .select('payload, created_at')
    .eq('dispute_id', params.id)
    .in('event_type', ['agent_analyzed', 'agent_analyzed_payout'])
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  // 3. Récupérer la dernière suggestion de résolution IA
  const { data: lastSuggestion } = await supabase
    .from('dispute_events')
    .select('payload, created_at')
    .eq('dispute_id', params.id)
    .eq('event_type', 'agent_analyzed')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  const isResolved = ['resolved', 'closed'].includes(dispute.status);

  return (
    <div className="container-page py-10">
      <Link
        href="/admin/disputes"
        className="text-sm text-etorf-primary hover:underline mb-4 inline-block"
      >
        ← Retour aux litiges
      </Link>

      {/* En-tête */}
      <div className="mb-8">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-etorf-neutral-900">
              Litige {pr?.reference || dispute.id.slice(0, 8)}
            </h1>
            <p className="text-etorf-neutral-500 mt-1">
              {caseTypeLabel(dispute.case_type)} · Ouvert le{' '}
              {new Date(dispute.opened_at).toLocaleString('fr-FR')}
            </p>
          </div>
          <span className={`badge ${statusColor(dispute.status)} text-sm px-3 py-1`}>
            {statusLabel(dispute.status)}
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Colonne gauche — Détails */}
        <div className="lg:col-span-2 space-y-6">
          {/* Transaction */}
          <div className="card p-6">
            <h2 className="font-semibold text-etorf-neutral-900 mb-4">
              Transaction
            </h2>
            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <InfoRow label="Référence" value={pr?.reference || '—'} mono />
              <InfoRow
                label="Montant"
                value={
                  pr
                    ? `${Number(pr.amount_expected).toLocaleString()} ${pr.currency}`
                    : '—'
                }
              />
              <InfoRow label="Statut paiement" value={pr?.status || '—'} />
              <InfoRow label="Offre" value={offer?.name || '—'} />
              <InfoRow
                label="Livraison"
                value={
                  offer
                    ? `${offer.delivery_type} (${offer.delivery_mechanism || 'auto'})`
                    : '—'
                }
              />
              <InfoRow
                label="ID transaction"
                value={pr?.transaction_id || '—'}
                mono
              />
              <InfoRow
                label="Client"
                value={
                  pr?.client_email
                    ? `${pr.client_email}${pr.client_phone ? ' · ' + pr.client_phone : ''}`
                    : pr?.client_phone || '—'
                }
              />
              <InfoRow
                label="Receveur"
                value={receiver?.display_name || '—'}
              />
              {receiver?.emergency_phone && (
                <InfoRow
                  label="Tél. urgence"
                  value={receiver.emergency_phone}
                />
              )}
              {dispute.opened_by && (
                <InfoRow label="Ouvert par" value={dispute.opened_by} />
              )}
            </div>
          </div>

          {/* Payout recipient (si payout) */}
          {dispute.payout_recipient_id && (
            <div className="card p-6">
              <h2 className="font-semibold text-etorf-neutral-900 mb-4">
                Destinataire du payout
              </h2>
              {(() => {
                const recipient = (dispute as any).payout_recipients;
                if (!recipient) return null;
                return (
                  <div className="grid md:grid-cols-2 gap-4 text-sm">
                    <InfoRow label="Nom" value={recipient.full_name} />
                    <InfoRow label="Téléphone" value={recipient.phone} />
                    <InfoRow label="Opérateur" value={recipient.operator} />
                    <InfoRow
                      label="Montant attendu"
                      value={`${Number(recipient.amount_expected).toLocaleString()} FCFA`}
                    />
                    <InfoRow label="Statut" value={recipient.status} />
                    <InfoRow
                      label="Preuves"
                      value={
                        <>
                          {recipient.identity_document_path && '✅ Pièce d\'identité'}
                          {recipient.balance_proof_path && ' · ✅ Capture solde'}
                        </>
                      }
                    />
                  </div>
                );
              })()}
            </div>
          )}

          {/* Raison d'escalade */}
          {dispute.escalated_reason && (
            <div className="card p-6 border-l-4 border-l-amber-500 bg-amber-50">
              <h2 className="font-semibold text-amber-900 mb-2">
                ⚠️ Raison d'escalade
              </h2>
              <p className="text-sm text-amber-900">
                {dispute.escalated_reason}
              </p>
              {dispute.escalated_at && (
                <p className="text-xs text-amber-700 mt-2">
                  Escaladé le {new Date(dispute.escalated_at).toLocaleString('fr-FR')}
                </p>
              )}
            </div>
          )}

          {/* Timeline */}
          <div className="card p-6">
            <h2 className="font-semibold text-etorf-neutral-900 mb-4">
              Historique ({events.length})
            </h2>
            {events.length === 0 ? (
              <p className="text-sm text-etorf-neutral-500">Aucun événement</p>
            ) : (
              <ol className="space-y-3">
                {events.map((ev: any) => (
                  <li key={ev.id} className="flex gap-3 text-sm">
                    <span className="text-lg">{actorIcon(ev.actor)}</span>
                    <div className="flex-1">
                      <p className="font-medium text-etorf-neutral-900">
                        {ev.event_type.replace(/_/g, ' ')}
                      </p>
                      {ev.payload && Object.keys(ev.payload).length > 0 && (
                        <pre className="text-xs text-etorf-neutral-500 mt-1 bg-etorf-neutral-50 rounded p-2 overflow-x-auto">
                          {JSON.stringify(ev.payload, null, 2)}
                        </pre>
                      )}
                      <p className="text-xs text-etorf-neutral-400 mt-1">
                        {ev.actor} ·{' '}
                        {new Date(ev.created_at).toLocaleString('fr-FR')}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Colonne droite — Actions + IA */}
        <div className="space-y-6">
          {/* Analyse IA */}
          {lastAnalysis && (
            <div className="card p-6">
              <h2 className="font-semibold text-etorf-neutral-900 mb-3">
                🤖 Dernière analyse IA
              </h2>
              <div className="space-y-2 text-sm">
                <p className="text-etorf-neutral-600 text-xs">
                  {new Date(lastAnalysis.created_at).toLocaleString('fr-FR')}
                </p>
                <pre className="text-xs bg-etorf-neutral-50 rounded p-3 overflow-x-auto max-h-64">
                  {JSON.stringify(lastAnalysis.payload, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {/* Décision admin */}
          {!isResolved && (
            <div className="card p-6">
              <h2 className="font-semibold text-etorf-neutral-900 mb-3">
                ⚖️ Décision admin
              </h2>
              <DisputeAdminActions
                disputeId={dispute.id}
                caseType={dispute.case_type}
              />
            </div>
          )}

          {/* Résolution (si déjà résolu) */}
          {isResolved && (
            <div className="card p-6 border-2 border-green-300 bg-green-50">
              <h2 className="font-semibold text-green-900 mb-2">
                ✅ Litige résolu
              </h2>
              <p className="text-sm text-green-900">
                Code : <strong>{dispute.resolution_code}</strong>
              </p>
              {dispute.resolution && (
                <p className="text-sm text-green-800 mt-2">
                  {dispute.resolution}
                </p>
              )}
              {dispute.resolved_at && (
                <p className="text-xs text-green-700 mt-2">
                  Le {new Date(dispute.resolved_at).toLocaleString('fr-FR')}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function InfoRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: any;
  mono?: boolean;
}) {
  return (
    <div>
      <p className="text-xs text-etorf-neutral-500">{label}</p>
      <p className={`font-medium text-etorf-neutral-900 ${mono ? 'font-mono text-xs' : ''}`}>
        {value}
      </p>
    </div>
  );
}

function caseTypeLabel(type: string): string {
  switch (type) {
    case 'case_a_payment_not_validated':
      return 'Cas A — Paiement non validé';
    case 'case_b_paid_nothing_received':
      return 'Cas B — Payé sans réception';
    case 'case_c_suspension':
      return 'Cas C — Suspension';
    case 'payout_case_a':
      return 'Payout Cas A';
    default:
      return type;
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case 'opened':
      return 'Ouvert';
    case 'agent_analyzing':
      return 'Analyse IA';
    case 'awaiting_receiver':
      return 'Attente receveur';
    case 'awaiting_admin':
      return 'Attente admin';
    case 'resolved':
      return 'Résolu';
    case 'closed':
      return 'Clos';
    default:
      return status;
  }
}

function statusColor(status: string): string {
  switch (status) {
    case 'resolved':
    case 'closed':
      return 'badge-success';
    case 'awaiting_admin':
      return 'badge-danger';
    case 'awaiting_receiver':
    case 'agent_analyzing':
      return 'badge-warning';
    default:
      return 'badge-neutral';
  }
}

function actorIcon(actor: string): string {
  switch (actor) {
    case 'client':
      return '👤';
    case 'receiver':
      return '🏪';
    case 'agent':
      return '🤖';
    case 'admin':
      return '👨‍💼';
    case 'system':
      return '⚙️';
    default:
      return '📌';
  }
              }
