const raw = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

/** Backend base URL without a trailing slash. */
export const API_URL = raw.replace(/\/+$/, '');
export const REQUEST_TIMEOUT_MS = 15_000;
