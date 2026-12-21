import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';
import { getAuthenticatedUser } from '@/lib/auth/get-user';

export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await getAuthenticatedUser();
    if (errorResponse) return errorResponse;

    const supabase = createAdminClient() as any;
    const notifications: any[] = [];

    // 1. Récupérer les receivers de l'utilisateur
    const { data: receivers } = await supabase
      .from('fund_receivers')
      .select('id')
      .eq('account_id', user.account_id);

    const receiverIds = (receivers || []).map((r: any) => r.id);

    if (receiverIds.length > 0) {
      // 2. Paiements en attente de confirmation
      const { data: pending } = await supabase
        .from('payment_requests')
        .select('id, reference, amount_expected, currency, submitted_at, offers(name)')
        .in('receiver_id', receiverIds)
        .in('status', ['paid_pending_verif', 'verifying', 'pending_manual'])
        .order('submitted_at', { ascending: false })
        .limit(5);

      for (const pr of pending || []) {
        notifications.push({
          id: `pending-${pr.id}`,
          title: `💰 Paiement à confirmer`,
          description: `${pr.offers?.name || 'Offre'} · ${Number(pr.amount_expected).toLocaleString()} ${pr.currency} · Réf ${pr.reference}`,
          href: '/receveur',
          icon: '💰',
          urgent: true,
        });
      }

      // 3. Livraisons à préciser (validées mais pas de temps max)
      const { data: needMax } = await supabase
        .from('payment_requests')
        .select('id, reference, amount_expected, currency, offers(name)')
        .in('receiver_id', receiverIds)
        .eq('status', 'validated')
        .eq('delivery_confirmation_required', true)
        .is('delivery_max_time_hours', null)
        .order('validated_at', { ascending: false })
        .limit(5);

      for (const pr of needMax || []) {
        notifications.push({
          id: `needmax-${pr.id}`,
          title: `⏱️ Temps max à définir`,
          description: `${pr.offers?.name || 'Offre'} · Réf ${pr.reference}`,
          href: '/receveur',
          icon: '⏱️',
          urgent: false,
        });
      }

      // 4. Livraisons à confirmer (deadline fixée + non confirmées)
      const { data: toConfirm } = await supabase
        .from('payment_requests')
        .select('id, reference, amount_expected, currency, delivery_deadline_at, offers(name)')
        .in('receiver_id', receiverIds)
        .eq('status', 'validated')
        .eq('delivery_confirmation_required', true)
        .not('delivery_max_time_hours', 'is', null)
        .is('delivery_concluded_at', null)
        .order('delivery_deadline_at', { ascending: true })
        .limit(5);

      for (const pr of toConfirm || []) {
        const isUrgent = pr.delivery_deadline_at && new Date(pr.delivery_deadline_at) < new Date(Date.now() + 3600 * 1000);
        notifications.push({
          id: `deliver-${pr.id}`,
          title: `📦 Livraison à confirmer`,
          description: `${pr.offers?.name || 'Offre'} · Réf ${pr.reference}`,
          href: '/receveur',
          icon: '📦',
          urgent: !!isUrgent,
        });
      }

      // 5. Litiges en attente
      const { data: disputes } = await supabase
        .from('disputes')
        .select('id, case_type, opened_at, payment_requests(reference)')
        .in('receiver_id', receiverIds)
        .not('status', 'in', '(resolved,closed)')
        .order('opened_at', { ascending: false })
        .limit(5);

      for (const d of disputes || []) {
        const isUrgent = ['awaiting_receiver', 'agent_analyzing'].includes(d.status);
        notifications.push({
          id: `dispute-${d.id}`,
          title: `⚖️ Litige ${isUrgent ? 'urgent' : 'en cours'}`,
          description: `${(d as any).payment_requests?.reference || 'Litige'} · à traiter`,
          href: '/receveur',
          icon: '⚖️',
          urgent: isUrgent,
        });
      }
    }

    return apiSuccess({ notifications });
  } catch (error: any) {
    console.error('Erreur API Notifications:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
