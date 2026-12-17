import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { request, setAuthToken, setUnauthorizedHandler } from '../lib/api';
import { clearSession, isExpired, loadSession, saveSession } from '../lib/session';
import type { Session } from '../lib/types';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface LoginResponse {
  accessToken: string;
  expiresAt: number | null;
}

interface AuthContextValue {
  status: Status;
  /** One-shot message for the login screen, e.g. after the session expired. */
  notice: string | null;
  clearNotice: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Changes the password, then signs in again with it (the server revokes the old session). */
  changePassword: (email: string, currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const MAX_TIMEOUT_MS = 2_147_483_647;
const FALLBACK_TTL_SECONDS = 3600;

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [notice, setNotice] = useState<string | null>(null);
  const sessionRef = useRef<Session | null>(null);
  // While the password is being rotated, a 401 is expected and must not sign the user out.
  const rotatingRef = useRef(false);

  const endSession = useCallback(
    async (message: string | null) => {
      sessionRef.current = null;
      setAuthToken(null);
      queryClient.clear(); // never show one user's cached data to the next
      await clearSession();
      setNotice(message);
      setStatus('signedOut');
    },
    [queryClient],
  );

  const startSession = useCallback(async (s: Session) => {
    sessionRef.current = s;
    setAuthToken(s.accessToken);
    await saveSession(s);
    setNotice(null);
    setStatus('signedIn');
  }, []);

  // Restore a saved session on launch.
  useEffect(() => {
    (async () => {
      const saved = await loadSession();
      if (saved && !isExpired(saved)) {
        sessionRef.current = saved;
        setAuthToken(saved.accessToken);
        setStatus('signedIn');
      } else {
        if (saved) await clearSession();
        setStatus('signedOut');
      }
    })();
  }, []);

  // The API rejected our token: sign out.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (!rotatingRef.current) void endSession('Your session expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [endSession]);

  // Auto-logout at expiry. Timers pause while the app is backgrounded, so also re-check on resume.
  useEffect(() => {
    if (status !== 'signedIn') return;
    const expire = () => void endSession('Your session expired. Please sign in again.');
    const session = sessionRef.current;
    if (!session) return;
    const remaining = session.expiresAt * 1000 - Date.now();
    if (remaining <= 0) {
      expire();
      return;
    }
    const timer = setTimeout(expire, Math.min(remaining, MAX_TIMEOUT_MS));
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && sessionRef.current && isExpired(sessionRef.current)) expire();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [status, endSession]);

  const signInWith = useCallback(
    async (path: string, body: unknown) => {
      const res = await request<LoginResponse>(path, { method: 'POST', body, public: true });
      const expiresAt = res.expiresAt ?? Math.floor(Date.now() / 1000) + FALLBACK_TTL_SECONDS;
      await startSession({ accessToken: res.accessToken, expiresAt });
    },
    [startSession],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      notice,
      clearNotice: () => setNotice(null),
      signIn: (email, password) => signInWith('/auth/login', { email, password }),
      register: (name, email, password) => signInWith('/auth/register', { name, email, password }),
      signOut: () => endSession(null),
      changePassword: async (email, currentPassword, newPassword) => {
        rotatingRef.current = true;
        try {
          await request('/auth/me/password', { method: 'POST', body: { currentPassword, newPassword } });
          try {
            await signInWith('/auth/login', { email, password: newPassword });
          } catch {
            await endSession('Your password was changed. Please sign in with the new one.');
          }
        } finally {
          rotatingRef.current = false;
        }
      },
    }),
    [status, notice, signInWith, endSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
