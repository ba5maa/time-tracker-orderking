import { supabaseAdmin } from '../lib/supabase.js';

/** Signed URLs live for an hour; we reuse them from memory for 50 minutes so lists stay fast. */
const URL_TTL_SECONDS = 3600;
const CACHE_MS = 50 * 60_000;
const MAX_CACHE_ENTRIES = 2000;

const cache = new Map<string, { url: string; expires: number }>();

/**
 * Signs many avatar paths with ONE storage call (not one per row) and caches the results.
 * The bucket stays private: callers only ever get short-lived signed URLs.
 * Failures degrade to "no avatar" (initials in the UI) instead of failing the request.
 */
export async function signAvatarPaths(paths: readonly (string | null | undefined)[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => !!p))];
  const result = new Map<string, string>();
  const now = Date.now();
  const missing: string[] = [];

  for (const path of unique) {
    const hit = cache.get(path);
    if (hit && hit.expires > now) result.set(path, hit.url);
    else missing.push(path);
  }
  if (missing.length === 0) return result;

  const { data, error } = await supabaseAdmin.storage.from('avatars').createSignedUrls(missing, URL_TTL_SECONDS);
  if (error || !data) return result;

  if (cache.size > MAX_CACHE_ENTRIES) {
    for (const [key, value] of cache) if (value.expires <= now) cache.delete(key);
    if (cache.size > MAX_CACHE_ENTRIES) cache.clear();
  }
  for (const item of data) {
    if (item.path && item.signedUrl) {
      cache.set(item.path, { url: item.signedUrl, expires: now + CACHE_MS });
      result.set(item.path, item.signedUrl);
    }
  }
  return result;
}

export const forgetAvatar = (path: string): void => {
  cache.delete(path);
};

export async function signedAvatarUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  return (await signAvatarPaths([path])).get(path) ?? null;
}
