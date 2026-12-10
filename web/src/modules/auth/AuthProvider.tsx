import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { onUnauthorized, tokenStore } from '@/shared/api/client';

interface AuthContextValue {
  isAuthenticated: boolean;
  signIn: (token: string) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Holds the session: just the JWT the API returned at login (24h). The user
 * data itself comes from GET /me through the profile module.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [token, setToken] = useState(() => tokenStore.get());

  const signIn = useCallback((t: string) => {
    tokenStore.set(t);
    setToken(t);
  }, []);

  const signOut = useCallback(() => {
    tokenStore.clear();
    // The remembered weekly vote belongs to this account, not to the browser.
    Object.keys(localStorage)
      .filter((k) => k.startsWith('pages.voted.'))
      .forEach((k) => localStorage.removeItem(k));
    setToken(null);
    qc.clear();
  }, [qc]);

  // Expired or invalid token: the API answers 401 → drop the session.
  useEffect(() => onUnauthorized(signOut), [signOut]);

  const value = useMemo(() => ({ isAuthenticated: !!token, signIn, signOut }), [token, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
