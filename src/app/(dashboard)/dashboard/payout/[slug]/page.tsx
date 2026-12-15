import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import ConfirmRecipientButton from './ConfirmRecipientButton';

export default async function CampaignDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient() as any;

  // Récupérer la campagne par slug
  const { data: campaign } = await admin
    .from('payout_campaigns')
    .select(
      'id, slug, reason, description, default_amount, active, payment_count, total_paid, expires_at, created_at, account_id'
    )
    .eq('slug', params.slug)
    .single();

  if (!campaign || campaign.account_id !== user.id) {
    redirect('/dashboard/payout');
  }

  // Récupérer les destinataires
  const { data: recipients } = await admin
    .from('payout_recipients')
    .select(
      'id, full_name, phone, operator, display_name_expected, amount_expected, status, paid_at, payment_request_id'
    )
    .eq('campaign_id', campaign.id)
    .order('created_at', { ascending: false });

  const publicLink = `${process.env.NEXT_PUBLIC_APP_URL || 'https://etorf.app'}/c/${campaign.slug}`;

  return (
    <div className="container-page py-10">
      <Link href="/dashboard/payout" className="text-sm text-etorf-primary hover:underline mb-4 inline-block">
        ← Retour aux campagnes
      </Link>

      <div className="card p-6 mb-6">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h1 className="text-2xl font-bold text-etorf-neutral-900">
              {campaign.reason}
            </h1>
            {campaign.description && (
              <p className="text-etorf-neutral-600 mt-1">{campaign.description}</p>
            )}
          </div>
          <span className={`badge ${campaign.active ? 'badge-success' : 'badge-neutral'}`}>
            {campaign.active ? 'Active' : 'Fermée'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm mb-4">
          <div>
            <p className="text-etorf-neutral-500">Paiements</p>
            <p className="font-semibold">{campaign.payment_count}</p>
          </div>
          <div>
            <p className="text-etorf-neutral-500">Total payé</p>
            <p className="font-semibold">
              {Number(campaign.total_paid).toLocaleString()} FCFA
            </p>
          </div>
        </div>

        <div className="bg-etorf-neutral-100 rounded p-3">
          <p className="text-xs text-etorf-neutral-500 mb-1">
            Lien public à partager avec les destinataires :
          </p>
          <p className="font-mono text-sm text-etorf-neutral-900 break-all">
            {publicLink}
          </p>
        </div>
      </div>

      <div className="mb-4 flex justify-between items-center">
        <h2 className="text-lg font-semibold text-etorf-neutral-900">
          Destinataires ({recipients?.length || 0})
        </h2>
      </div>

      {!recipients || recipients.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-etorf-neutral-500">
            Aucun destinataire inscrit pour le moment. Partagez le lien public ci-dessus.
          </p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-etorf-neutral-100 text-etorf-neutral-700">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Nom</th>
                <th className="text-left px-4 py-3 font-semibold">Téléphone</th>
                <th className="text-right px-4 py-3 font-semibold">Montant</th>
                <th className="text-center px-4 py-3 font-semibold">Statut</th>
                <th className="text-right px-4 py-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-etorf-neutral-200">
              {recipients.map((r: any) => (
                <tr key={r.id} className="hover:bg-etorf-neutral-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-etorf-neutral-900">{r.full_name}</p>
                    <p className="text-xs text-etorf-neutral-500">
                      Affiche : {r.display_name_expected}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-etorf-neutral-700">
                    {r.phone}
                    <div className="text-xs text-etorf-neutral-500">{r.operator}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-medium">
                    {Number(r.amount_expected).toLocaleString()} FCFA
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`badge ${
                      r.status === 'paid' ? 'badge-success' :
                      r.status === 'disputed' ? 'badge-danger' : 'badge-warning'
                    }`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {r.status === 'pending' ? (
                      <ConfirmRecipientButton recipientId={r.id} />
                    ) : r.payment_request_id ? (
                      <span className="text-xs text-etorf-neutral-500">Payé</span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
