import { API_URL, REQUEST_TIMEOUT_MS } from '../config';
import { devLog } from './log';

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

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  form?: FormData;
  /** Skip the Authorization header and the auto-logout on 401 (login, register, ...). */
  public?: boolean;
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (!opts.public && authToken) headers.Authorization = `Bearer ${authToken}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
      signal: controller.signal,
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'AbortError';
    devLog(`${opts.method ?? 'GET'} ${path} network error:`, err instanceof Error ? err.message : err);
    const detail = err instanceof Error ? err.message : String(err);
    // Only genuine connectivity failures get the "check your connection" text; anything else
    // (e.g. the request could not be built) shows its real reason instead of misleading the user.
    const looksLikeNetwork = /network request failed|failed to fetch|internet|offline|connection|timed out|econn|enotfound/i.test(detail);
    throw new ApiError(
      0,
      timedOut
        ? 'The server took too long to respond.'
        : looksLikeNetwork
          ? 'Cannot reach the server. Check your connection.'
          : `The request could not be sent: ${detail}`,
    );
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    devLog(`${opts.method ?? 'GET'} ${path} -> ${res.status}`, text.slice(0, 200));
    if (res.status === 401 && !opts.public) onUnauthorized?.();
    const message =
      typeof json === 'object' && json !== null && typeof (json as { message?: unknown }).message === 'string'
        ? (json as { message: string }).message
        : 'Something went wrong. Please try again.';
    throw new ApiError(res.status, message);
  }
  return json as T;
}
