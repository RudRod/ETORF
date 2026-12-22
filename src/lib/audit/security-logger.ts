import 'server-only';
import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export type SecurityEventType =
  | 'auth_failed'
  | 'auth_forbidden'
  | 'rate_limited'
  | 'csrf_blocked'
  | 'suspicious_activity';

export async function logSecurityEvent(
  eventType: SecurityEventType,
  req: NextRequest,
  details: {
    account_id?: string | null;
    email?: string | null;
    action?: string;
    reason?: string;
    metadata?: Record<string, any>;
  } = {}
): Promise<void> {
  try {
    const supabase = createAdminClient() as any;

    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      req.headers.get('x-real-ip') ||
      null;
    const userAgent = req.headers.get('user-agent') || null;
    const path = req.nextUrl.pathname;
    const method = req.method;

    await supabase.from('audit_log').insert({
      actor_type: details.account_id ? 'account' : 'system',
      actor_id: details.account_id || null,
      action: `security.${eventType}`,
      target_table: 'security',
      target_id: null,
      after: {
        path,
        method,
        ip,
        user_agent: userAgent,
        email: details.email || null,
        action: details.action || null,
        reason: details.reason || null,
        ...(details.metadata || {}),
      },
    });
  } catch (err) {
    // Ne bloque jamais la requête principale
    console.error('[SecurityLogger] Erreur log:', err);
  }
}
