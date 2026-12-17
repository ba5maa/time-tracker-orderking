import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { Me } from '../lib/types';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface AuthValue {
  status: Status;
  me: Me | null;
  /** Message to show on the login page (e.g. why access was denied). */
  notice: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);
const NOT_STAFF = 'This dashboard is for managers and admins only.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  // The token whose profile lookup has finished. Until it matches the session we are still "loading",
  // which avoids a one-render flash of "signed out" (and a redirect to /login) right after a page reload.
  const [resolvedToken, setResolvedToken] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Keep only the session here; no other Supabase calls inside this callback (they can deadlock).
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  // Load the profile (and role) for the current session from the API, which is the authority.
  const token = session?.access_token;
  useEffect(() => {
    if (!token) {
      setMe(null);
      return;
    }
    let cancelled = false;
    api<Me>('/auth/me', { token })
      .then(async (profile) => {
        if (cancelled) return;
        if (profile.role === 'employee') {
          setNotice(NOT_STAFF);
          setMe(null);
          await supabase.auth.signOut();
        } else {
          setNotice(null);
          setMe(profile);
        }
      })
      .catch(async (err: unknown) => {
        if (cancelled) return;
        setNotice(err instanceof ApiError ? err.message : 'Could not load your account.');
        setMe(null);
        await supabase.auth.signOut();
      })
      .finally(() => !cancelled && setResolvedToken(token));
    return () => {
      cancelled = true;
    };
  }, [token]);

  const signIn = useCallback(async (email: string, password: string) => {
    setNotice(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    // One generic message: never reveal whether the email exists.
    if (error) throw new Error('Invalid email or password.');
  }, []);

  const signOut = useCallback(async () => {
    setNotice(null);
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthValue>(() => {
    const status: Status = !sessionReady || (token && resolvedToken !== token) ? 'loading' : session && me ? 'signedIn' : 'signedOut';
    return { status, me, notice, signIn, signOut };
  }, [sessionReady, session, token, me, resolvedToken, notice, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
