import { ApiError } from './errors';

/**
 * HTTP client for the Go API. Every module's api.ts goes through here —
 * the front's equivalent of the infrastructure layer.
 *
 * - Requests go to /api on the same origin (Vite proxy in dev, Vercel
 *   rewrite in production), so the API needs no CORS.
 * - The session JWT lives in an HttpOnly cookie the API sets at login
 *   (issue #30): JavaScript never sees it, so there is no token in
 *   localStorage and no `Authorization` header from the browser. The
 *   browser sends the cookie with every request (`credentials:
 *   'include'`). SameSite=Lax keeps cross-site POSTs from carrying it.
 *   The API still accepts `Authorization: Bearer` for scripts and curl.
 * - A 401 clears the session (see auth/AuthProvider).
 * - With VITE_USE_MOCKS=true, requests are answered by an in-memory fake
 *   of the API (mock.ts) instead of the network. The mock cannot set a
 *   real cookie, so the "cookie" there is a sessionStorage value this
 *   client reads and writes — the only place the token exists on the
 *   client, mock-only, and never in localStorage.
 */

export const API_BASE = '/api';
// import.meta.env only exists in the Vite bundle; the e2e runner imports
// this module in plain Node (for MOCK_SESSION_KEY), where it is undefined.
export const USE_MOCKS = import.meta.env?.VITE_USE_MOCKS === 'true';

// Issue #48: belt and braces next to the vite.config.ts build guard —
// a production bundle must never talk to the in-memory fake API (fixed
// demo token, demo admin user), even if it was built by a path that
// skipped the config check.
if (USE_MOCKS && import.meta.env.PROD) {
  throw new Error(
    'VITE_USE_MOCKS=true must never be set for production builds: the mock API serves fake data and a demo admin account.',
  );
}

/** Key of the mock-mode session stand-in (see above). Not a credential store. */
export const MOCK_SESSION_KEY = 'pages.mock-session';

function mockSession(): string | null {
  try {
    return sessionStorage.getItem(MOCK_SESSION_KEY);
  } catch {
    return null; // storage unavailable (e.g. private mode): mock only
  }
}

function setMockSession(token: string | null) {
  try {
    if (token) sessionStorage.setItem(MOCK_SESSION_KEY, token);
    else sessionStorage.removeItem(MOCK_SESSION_KEY);
  } catch {
    // storage unavailable: mock only, ignore
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

/** Listeners notified when the API rejects the session. */
const unauthorizedListeners = new Set<() => void>();
export function onUnauthorized(fn: () => void) {
  unauthorizedListeners.add(fn);
  return () => {
    unauthorizedListeners.delete(fn);
  };
}

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  let status: number;
  let data: unknown;

  if (USE_MOCKS) {
    const { mockFetch } = await import('./mock');
    // The mock stands in for the session cookie: the token it returned at
    // login is sent back as a Bearer header, the way the e2e fixture and
    // the mock read it. Real mode never sends this header.
    ({ status, data } = await mockFetch(method, path, body, mockSession()));
    if (status >= 200 && status < 300) {
      if (path.startsWith('/auth/discord/callback')) {
        const token = (data as { token?: unknown } | null)?.token;
        if (typeof token === 'string' && token) setMockSession(token);
      } else if (method === 'POST' && path === '/auth/logout') {
        setMockSession(null);
      }
    }
  } else {
    const res = await fetch(API_BASE + path, {
      method,
      credentials: 'include', // send the HttpOnly session cookie
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    status = res.status;
    data = await res.json().catch(() => null);
  }

  if (status < 200 || status >= 300) {
    if (status === 401) unauthorizedListeners.forEach((fn) => fn());
    const msg = (data as { error?: string } | null)?.error ?? 'request failed';
    throw new ApiError(status, msg);
  }
  return data as T;
}

export const http = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};
