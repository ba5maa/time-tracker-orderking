import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import ws from 'ws';
import { env } from '../config/env.js';

// `ws` is needed on Node < 22, where supabase-js has no native WebSocket (Realtime is unused here).
const options = {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { transport: ws as unknown as typeof WebSocket },
} as const;

/** Service-role client. Bypasses RLS: only use after the caller has been authorized. */
export const supabaseAdmin: SupabaseClient = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  options,
);

/** Anon client for end-user auth flows (sign-in, password reset). Create one per call. */
export function createAnonClient(): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, options);
}
