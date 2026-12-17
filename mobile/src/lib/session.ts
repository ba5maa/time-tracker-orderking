import * as SecureStore from 'expo-secure-store';
import type { Session } from './types';

const KEY = 'tt.session';

/** The JWT lives only in the OS keychain/keystore (SecureStore), never in plain storage. */
export async function loadSession(): Promise<Session | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' && parsed !== null &&
      typeof (parsed as Session).accessToken === 'string' &&
      typeof (parsed as Session).expiresAt === 'number'
    ) {
      return parsed as Session;
    }
  } catch {
    // corrupted or unreadable: treat as signed out
  }
  return null;
}

export async function saveSession(session: Session): Promise<void> {
  await SecureStore.setItemAsync(KEY, JSON.stringify(session));
}

export async function clearSession(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {
    // nothing to clear
  }
}

export const isExpired = (s: Session, nowMs = Date.now()): boolean => s.expiresAt * 1000 <= nowMs;
