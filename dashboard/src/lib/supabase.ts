import { createClient } from '@supabase/supabase-js';
import { env } from './env';

/** Used only for sign-in / session handling. All data goes through the backend API. */
export const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  // detectSessionInUrl is off: the reset-password page reads its own token, and a recovery link must never
  // sign anyone into the dashboard (employees are refused here).
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
