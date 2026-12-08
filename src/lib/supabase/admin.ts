import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Service-role Supabase client for server-only code paths that must bypass RLS
// (e.g. reading a public-by-token workflow that lives in another workspace).
// NEVER import this into client components.
export function getAdminClient(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
}
