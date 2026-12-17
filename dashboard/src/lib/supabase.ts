import { createClient } from '@supabase/supabase-js';
import { env } from './env';

/** Used only for sign-in / session handling. All data goes through the backend API. */
export const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: { persistSession: true, autoRefreshToken: true },
});
