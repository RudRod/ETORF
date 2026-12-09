// =====================================================================
// ETORF — Client Supabase administrateur (service role)
//
// ⚠️  DANGER : ce client bypass TOUTES les politiques RLS.
//     Il ne doit JAMAIS être importé dans un composant client ni
//     exposé au navigateur.
//
// Usage exclusif :
//   - Route Handlers serveur (API)
//   - Server Actions sensibles
//   - Jobs cron
//   - Agent IA de litiges
// =====================================================================

import 'server-only';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import type { Database } from './types';

let adminClient: ReturnType<typeof createSupabaseClient<Database>> | null = null;

export function createAdminClient() {
  if (adminClient) {
    return adminClient;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY doivent être définis'
    );
  }

  adminClient = createSupabaseClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return adminClient;
}
