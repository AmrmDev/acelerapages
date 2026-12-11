import { ApiError } from './errors';

/**
 * HTTP client for the Go API. Every module's api.ts goes through here —
 * the front's equivalent of the infrastructure layer.
 *
 * - Requests go to /api on the same origin (Vite proxy in dev, reverse
 *   proxy on the VPS), so the API needs no CORS.
 * - The JWT from the Discord login goes in `Authorization: Bearer`.
 * - A 401 clears the session (see auth/session.ts).
 * - With VITE_USE_MOCKS=true, requests are answered by an in-memory fake
 *   of the API (mock.ts) instead of the network.
 */

export const API_BASE = '/api';
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

// Issue #48: belt and braces next to the vite.config.ts build guard —
// a production bundle must never talk to the in-memory fake API (fixed
// demo token, demo admin user), even if it was built by a path that
// skipped the config check.
if (USE_MOCKS && import.meta.env.PROD) {
  throw new Error(
    'VITE_USE_MOCKS=true must never be set for production builds: the mock API serves fake data and a demo admin account.',
  );
}

const TOKEN_KEY = 'pages.token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

type Method = 'GET' | 'POST' | 'PATCH';

/** Listeners notified when the API rejects the token. */
const unauthorizedListeners = new Set<() => void>();
export function onUnauthorized(fn: () => void) {
  unauthorizedListeners.add(fn);
  return () => {
    unauthorizedListeners.delete(fn);
  };
}

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const token = tokenStore.get();

  let status: number;
  let data: unknown;

  if (USE_MOCKS) {
    const { mockFetch } = await import('./mock');
    ({ status, data } = await mockFetch(method, path, body, token));
  } else {
    const res = await fetch(API_BASE + path, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
};
