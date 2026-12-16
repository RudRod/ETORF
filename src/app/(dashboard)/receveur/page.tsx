import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import ConfirmPaymentCard from './ConfirmPaymentCard';
import SetDeliveryMaxCard from './SetDeliveryMaxCard';
import ConfirmDeliveryCard from './ConfirmDeliveryCard';

export default async function ReceveurPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient() as any;

  // Récupérer tous les receivers de l'utilisateur
  const { data: receivers } = await admin
    .from('fund_receivers')
    .select('id, display_name, kind')
    .eq('account_id', user.id);

  const receiverIds = (receivers || []).map((r: any) => r.id);

  // 1. Paiements à confirmer (avant validation)
  let pendingRequests: any[] = [];
  if (receiverIds.length > 0) {
    const { data } = await admin
      .from('payment_requests')
      .select(
        `id, reference, amount_expected, currency, status, created_at, expires_at,
         client_operator, client_phone, transaction_id, submitted_at,
         offers(name),
         fund_receivers(display_name)`
      )
      .in('receiver_id', receiverIds)
      .in('status', ['paid_pending_verif', 'verifying', 'pending_manual'])
      .order('submitted_at', { ascending: false })
      .limit(50);

    pendingRequests = data || [];
  }

  // 2. Livraisons à préciser (validées mais delivery_max_time_hours non défini)
  let needMaxTime: any[] = [];
  if (receiverIds.length > 0) {
    const { data } = await admin
      .from('payment_requests')
      .select(
        `id, reference, amount_expected, currency, validated_at,
         offers(name, delivery_interval_hours),
         fund_receivers(display_name)`
      )
      .in('receiver_id', receiverIds)
      .eq('status', 'validated')
      .eq('delivery_confirmation_required', true)
      .is('delivery_max_time_hours', null)
      .order('validated_at', { ascending: false })
      .limit(50);

    needMaxTime = data || [];
  }

  // 3. Livraisons à confirmer (deadline définie + receveur n'a pas encore confirmé)
  let toConfirmDelivery: any[] = [];
  if (receiverIds.length > 0) {
    const { data } = await admin
      .from('payment_requests')
      .select(
        `id, reference, amount_expected, currency, validated_at,
         delivery_max_time_hours, delivery_deadline_at,
         delivery_concluded_at, delivery_conclusion_type,
         receiver_delivery_confirmed_at, client_delivery_confirmed_at,
         client_email,
         offers(name),
         fund_receivers(display_name),
         delivery_confirmations(party, confirmed_at)`
      )
      .in('receiver_id', receiverIds)
      .eq('status', 'validated')
      .eq('delivery_confirmation_required', true)
      .not('delivery_max_time_hours', 'is', null)
      .is('delivery_concluded_at', null)
      .order('delivery_deadline_at', { ascending: true })
      .limit(50);

    // Filtrer ceux où le receveur n'a pas encore confirmé
    toConfirmDelivery = (data || []).filter((pr: any) => {
      const confirmations = pr.delivery_confirmations || [];
      return !confirmations.some((c: any) => c.party === 'receiver');
    });
  }

  const totalPending = pendingRequests.length;
  const totalNeedMax = needMaxTime.length;
  const totalToConfirm = toConfirmDelivery.length;
  const allEmpty = totalPending === 0 && totalNeedMax === 0 && totalToConfirm === 0;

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
          📥 Paiements et livraisons
        </h1>
        <p className="text-etorf-neutral-500 text-sm mt-1">
          Confirmez les paiements et gérez les livraisons en cours.
        </p>
      </div>

      {allEmpty ? (
        <div className="card p-12 text-center">
          <div className="text-5xl mb-4">✅</div>
          <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
            Tout est à jour
          </h3>
          <p className="text-etorf-neutral-500">
            Aucun paiement en attente, aucune livraison à préciser ou à confirmer.
          </p>
        </div>
      ) : (
        <div className="space-y-10">
          {/* SECTION 1 — Paiements à confirmer */}
          {totalPending > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-4">
                <span className="badge badge-warning text-sm">
                  {totalPending}
                </span>
                <h2 className="text-lg font-semibold text-etorf-neutral-900">
                  💰 Paiements à confirmer
                </h2>
              </div>
              <p className="text-sm text-etorf-neutral-500 mb-4">
                Un client a soumis un paiement. Vérifiez votre Mobile Money et
                confirmez les 3 points obligatoires.
              </p>
              <div className="space-y-4">
                {pendingRequests.map((pr: any) => (
                  <ConfirmPaymentCard key={pr.id} request={pr} />
                ))}
              </div>
            </section>
          )}

          {/* SECTION 2 — Livraisons à préciser */}
          {totalNeedMax > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-4">
                <span className="badge badge-warning text-sm">
                  {totalNeedMax}
                </span>
                <h2 className="text-lg font-semibold text-etorf-neutral-900">
                  ⏱️ Livraisons à préciser
                </h2>
              </div>
              <p className="text-sm text-etorf-neutral-500 mb-4">
                Vous avez validé ces paiements. Précisez le temps max pour
                satisfaire le client (il s'engage à le respecter).
              </p>
              <div className="space-y-4">
                {needMaxTime.map((pr: any) => (
                  <SetDeliveryMaxCard key={pr.id} request={pr} />
                ))}
              </div>
            </section>
          )}

          {/* SECTION 3 — Livraisons à confirmer */}
          {totalToConfirm > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-4">
                <span className="badge badge-success text-sm">
                  {totalToConfirm}
                </span>
                <h2 className="text-lg font-semibold text-etorf-neutral-900">
                  📦 Livraisons à confirmer
                </h2>
              </div>
              <p className="text-sm text-etorf-neutral-500 mb-4">
                Confirmez la livraison au client dès qu'elle est effective.
                Le client recevra une alerte de son côté.
              </p>
              <div className="space-y-4">
                {toConfirmDelivery.map((pr: any) => (
                  <ConfirmDeliveryCard key={pr.id} request={pr} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
