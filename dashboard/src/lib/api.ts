import { env } from './env';
import { supabase } from './supabase';

/** Matches the backend's { statusCode, error, message } error format. */
export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  /** Use this token instead of the stored session (needed inside auth-state callbacks). */
  token?: string;
}

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const token = opts.token ?? (await supabase.auth.getSession()).data.session?.access_token;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(`${env.apiUrl}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, `Cannot reach the API at ${env.apiUrl}. Is the backend running?`);
  }

  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    if (res.status === 401 && !opts.token) await supabase.auth.signOut(); // expired or revoked session
    const message =
      typeof json === 'object' && json !== null && typeof (json as { message?: unknown }).message === 'string'
        ? (json as { message: string }).message
        : 'Something went wrong. Please try again.';
    throw new ApiError(res.status, message);
  }
  return json as T;
}

/** Query string from defined values only. */
export function qs(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  const s = sp.toString();
  return s ? `?${s}` : '';
}
