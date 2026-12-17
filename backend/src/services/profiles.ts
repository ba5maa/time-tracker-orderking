import { supabaseAdmin } from '../lib/supabase.js';

/**
 * Makes sure a `profiles` row exists for an auth user. The DB trigger normally creates it;
 * this is a safety net so the API works even if the trigger is missing or failed.
 *
 * The role is deliberately not set here: the column default ('employee') applies, and an
 * existing row (possibly an admin) is never touched. Nothing from the client is used for role.
 */
export async function ensureProfile(user: {
  id: string;
  email?: string | undefined;
  user_metadata?: Record<string, unknown> | undefined;
}): Promise<void> {
  const metaName = user.user_metadata?.name;
  const fallback = user.email?.split('@')[0] ?? 'User';
  const name =
    (typeof metaName === 'string' ? metaName.trim() : '').slice(0, 100) || fallback.slice(0, 100);

  const { error } = await supabaseAdmin
    .from('profiles')
    .upsert({ id: user.id, name }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) throw error;
}
