import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';

export async function GET(req: NextRequest) {
  // Vérification du secret cron
  const authHeader = req.headers.get('authorization');
  const expectedSecret = `Bearer ${process.env.CRON_SECRET}`;
  if (authHeader !== expectedSecret) {
    return apiError('Non autorisé', 401);
  }

  const supabase = createAdminClient() as any;
  const summary = {
    processed: 0,
    failed: 0,
    rccm_required: 0,
    tier_pending: 0,
  };
  const details: any[] = [];

  try {
    // 1. Récupérer tous les receivers actifs (hors système ETORF)
    const { data: receivers } = await supabase
      .from('fund_receivers')
      .select('id, display_name, kind, tier')
      .eq('status', 'active')
      .not('kind', 'eq', 'etorf_system')
      .limit(500);

    if (!receivers || receivers.length === 0) {
      return apiSuccess({
        message: 'Aucun receiver actif à traiter',
        summary,
        details,
      });
    }

    // 2. Pour chaque receiver, appeler fn_compute_volume_snapshot
    for (const receiver of receivers) {
      try {
        const { error: rpcErr } = await supabase.rpc(
          'fn_compute_volume_snapshot',
          { p_receiver_id: receiver.id }
        );

        if (rpcErr) {
          console.error(
            `[VolumeSnapshots] Erreur receiver ${receiver.id}:`,
            rpcErr
          );
          summary.failed += 1;
          details.push({
            receiver_id: receiver.id,
            display_name: receiver.display_name,
            status: 'error',
            error: rpcErr.message,
          });
          continue;
        }

        summary.processed += 1;

        // 3. Vérifier si RCCM est requis ou palier en attente
        const { data: latestSnapshot } = await supabase
          .from('volume_snapshots')
          .select(
            'rccm_required, tier_change_pending, computed_tier, current_tier, validated_volume_30d'
          )
          .eq('receiver_id', receiver.id)
          .order('snapshot_date', { ascending: false })
          .limit(1)
          .single();

        if (latestSnapshot?.rccm_required) {
          summary.rccm_required += 1;
        }
        if (latestSnapshot?.tier_change_pending) {
          summary.tier_pending += 1;

          // Alerte admin : palier en attente d'action
          await supabase.rpc('fn_admin_enqueue', {
            p_kind: 'license_tier_upgrade',
            p_summary: `Changement de palier en attente : ${receiver.display_name}`,
            p_receiver_id: receiver.id,
            p_priority: 5,
            p_metadata: {
              from_tier: latestSnapshot.current_tier,
              to_tier: latestSnapshot.computed_tier,
              volume_30d: Number(latestSnapshot.validated_volume_30d),
            },
          });
        }

        details.push({
          receiver_id: receiver.id,
          display_name: receiver.display_name,
          status: 'processed',
          volume_30d: latestSnapshot?.validated_volume_30d
            ? Number(latestSnapshot.validated_volume_30d)
            : 0,
          computed_tier: latestSnapshot?.computed_tier || 0,
          rccm_required: latestSnapshot?.rccm_required || false,
        });
      } catch (err: any) {
        console.error(
          `[VolumeSnapshots] Exception receiver ${receiver.id}:`,
          err
        );
        summary.failed += 1;
        details.push({
          receiver_id: receiver.id,
          status: 'exception',
          error: err.message,
        });
      }
    }

    // 4. Appliquer les changements de palier (au prochain renouvellement)
    // Pour chaque receiver avec tier_change_pending, on vérifie si une licence
    // a été renouvelée depuis le dernier changement. Si oui, on applique le palier.
    // (Pour l'instant, on laisse l'admin confirmer manuellement via /admin/licenses)
    // → on note juste dans le résumé.

    return apiSuccess({
      message: `Cron volume-snapshots terminé. ${summary.processed} traités.`,
      summary,
      details,
    });
  } catch (error: any) {
    console.error('Erreur API Cron Volume Snapshots:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
            }
