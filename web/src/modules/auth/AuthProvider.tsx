import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { onUnauthorized } from '@/shared/api/client';
import { checkSession, logoutSession } from './api';

interface AuthContextValue {
  isAuthenticated: boolean;
  /** True once the app has asked the API whether a session exists. */
  sessionKnown: boolean;
  signIn: () => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Holds the session. The JWT itself lives in an HttpOnly cookie the JS
 * cannot read (issue #30), so this provider only tracks whether a session
 * exists — it never holds a token. On load it asks the API once (GET
 * /auth/session); until that answer comes back the session is unknown and
 * protected routes wait instead of guessing.
 *
 * The user data itself comes from GET /me through the profile module.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<'unknown' | 'in' | 'out'>('unknown');

  const signIn = useCallback(() => setSession('in'), []);

  const signOut = useCallback(() => {
    // Best-effort: ask the API to clear the session cookie. The local
    // state flips even if the request fails (offline, API down).
    void logoutSession();
    // The remembered weekly vote belongs to this account, not to the browser.
    Object.keys(localStorage)
      .filter((k) => k.startsWith('pages.voted.'))
      .forEach((k) => localStorage.removeItem(k));
    setSession('out');
    qc.clear();
  }, [qc]);

  useEffect(() => {
    let cancelled = false;
    checkSession().then((ok) => {
      if (!cancelled) setSession(ok ? 'in' : 'out');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Expired or invalid session: the API answers 401 → drop the session.
  useEffect(() => onUnauthorized(signOut), [signOut]);

  const value = useMemo(
    () => ({ isAuthenticated: session === 'in', sessionKnown: session !== 'unknown', signIn, signOut }),
    [session, signIn, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
