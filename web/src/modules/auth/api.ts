import { API_BASE, USE_MOCKS, http } from '@/shared/api/client';
import type { LoginResponse } from './model/types';

const RETURN_KEY = 'pages.returnTo';

/**
 * Only same-site paths: "/x" yes, "//evil.com" or "https://…" no, so the
 * return trip after login can never become an open redirect.
 */
export function safeReturnPath(path: unknown): string | null {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) return null;
  if (path.startsWith('/login') || path.startsWith('/auth/')) return null;
  return path;
}

/** Reads and forgets where the person was going before the Discord round-trip. */
export function takeReturnPath(): string {
  const saved = safeReturnPath(sessionStorage.getItem(RETURN_KEY));
  sessionStorage.removeItem(RETURN_KEY);
  return saved ?? '/';
}

/**
 * Starts the Discord login: a full-page navigation to the API, which
 * redirects (302) to Discord with a signed state. Discord then sends the
 * browser to the front's /auth/callback (DISCORD_REDIRECT_URI).
 *
 * `returnTo` is kept in sessionStorage (this tab only) so the callback can
 * open the page the person asked for. It is never sent to the API.
 * Used straight as an onClick, the argument is the click event: ignored.
 */
export function startDiscordLogin(returnTo?: unknown) {
  const path = safeReturnPath(returnTo);
  if (path) sessionStorage.setItem(RETURN_KEY, path);
  else sessionStorage.removeItem(RETURN_KEY);
  if (USE_MOCKS) {
    window.location.assign('/auth/callback?code=mock&state=mock');
    return;
  }
  window.location.assign(`${API_BASE}/auth/discord/login`);
}

/** Completes the login with the code/state Discord handed to the front. */
export function completeDiscordLogin(code: string, state: string) {
  const q = new URLSearchParams({ code, state });
  return http.get<LoginResponse>(`/auth/discord/callback?${q}`);
}

/**
 * Asks the API whether this browser holds a valid session (GET
 * /auth/session). The session lives in an HttpOnly cookie the JS cannot
 * read (issue #30), so on load the app asks instead of guessing. Any
 * failure — 401, offline, API down — counts as "no session".
 */
export async function checkSession(): Promise<boolean> {
  try {
    await http.get<{ user_id: string }>('/auth/session');
    return true;
  } catch {
    return false;
  }
}

/**
 * Ends the session: the API clears the session cookie (POST /auth/logout).
 * Best-effort — the caller flips the local state either way, so a failed
 * request (offline, API down) never leaves the app thinking it is still
 * logged in.
 */
export async function logoutSession(): Promise<void> {
  try {
    await http.post<void>('/auth/logout', undefined);
  } catch {
    // The cookie is already gone or unreachable; nothing to do.
  }
}
