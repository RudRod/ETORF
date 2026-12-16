import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import ConfirmPaymentCard from './ConfirmPaymentCard';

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

  // Demandes en attente de confirmation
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
          📥 Paiements à confirmer
        </h1>
        <p className="text-etorf-neutral-500 text-sm mt-1">
          Confirmez manuellement les paiements en vérifiant votre Mobile Money.
        </p>
      </div>

      {pendingRequests.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-5xl mb-4">✅</div>
          <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
            Aucun paiement en attente
          </h3>
          <p className="text-etorf-neutral-500">
            Tous vos paiements sont à jour.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingRequests.map((pr: any) => (
            <ConfirmPaymentCard key={pr.id} request={pr} />
          ))}
        </div>
      )}
    </div>
  );
}
