import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import PaymentsClient from './PaymentsClient';

export default async function PaymentsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient() as any;

  // Récupérer les receivers de l'utilisateur
  const { data: receivers } = await admin
    .from('fund_receivers')
    .select('id')
    .eq('account_id', user.id);

  const receiverIds = (receivers || []).map((r: any) => r.id);

  // Récupérer les paiements
  let payments: any[] = [];
  if (receiverIds.length > 0) {
    const { data } = await admin
      .from('payment_requests')
      .select(
        `id, reference, amount_expected, currency, status, created_at,
         submitted_at, validated_at, client_operator, client_phone, transaction_id,
         delivery_confirmation_required, delivery_concluded_at,
         offers(name),
         fund_receivers(display_name),
         receipts(receipt_number)`
      )
      .in('receiver_id', receiverIds)
      .order('created_at', { ascending: false })
      .limit(200);

    payments = data || [];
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
          💰 Paiements
        </h1>
        <p className="text-etorf-neutral-500 mt-1">
          Historique complet de vos paiements reçus
        </p>
      </div>

      <PaymentsClient initialPayments={payments} />
    </div>
  );
}
