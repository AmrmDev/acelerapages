import { test as base, expect } from '@playwright/test';
import { MOCK_SESSION_KEY } from '../src/shared/api/client';
import { MOCK_TOKEN, createMockApi } from '../src/shared/api/mock';

export type Call = { method: string; path: string; status: number; body: unknown };
type Reply = { status: number; data: unknown };
type Override = (req: { method: string; path: string; body: unknown }) => Reply | undefined;

export interface FakeApi {
  /** Every request that reached the fake API, in order. */
  calls: Call[];
  /** Answer some requests differently (e.g. force a 403); return undefined to pass through. */
  override(fn: Override): void;
  /** How many requests matched method + path prefix. */
  count(method: string, pathPrefix: string): number;
}

export const test = base.extend<{ api: FakeApi; loggedIn: void }>({
  api: async ({ page }, use) => {
    const fake = createMockApi({ latency: false });
    const calls: Call[] = [];
    let override: Override | undefined;

    // Open Library (covers + suggestions) is outside the app: tests never
    // reach the internet. Search answers only the fixture book "O Alienista"
    // (for the suggestion test); cover lookups find nothing, so covers stay
    // the generated ones and screenshots are stable.
    await page.route(/^https:\/\/(covers\.)?openlibrary\.org\//, (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === 'covers.openlibrary.org') return route.fulfill({ status: 404, body: '' });
      const q = (u.searchParams.get('q') ?? '').toLowerCase();
      const docs = q.includes('alien')
        ? [{ key: '/works/OL1W', title: 'O Alienista', author_name: ['Machado de Assis'], cover_i: 101, first_publish_year: 1882 }]
        : [];
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ docs }) });
    });

    // Match the PATH prefix, not a substring: Vite serves app modules such as
    // /src/shared/api/client.ts, and a '**/api/**' glob would swallow them.
    await page.route((u) => u.pathname.startsWith('/api/'), async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const method = req.method();
      const path = url.pathname.replace(/^\/api/, '') + url.search;
      const raw = req.postData();
      const body = raw ? JSON.parse(raw) : undefined;

      // The real API 302s to Discord, which sends the browser back to the
      // front's /auth/callback. Discord is out of scope: go straight back.
      if (path.startsWith('/auth/discord/login')) {
        calls.push({ method, path, status: 302, body });
        return route.fulfill({ status: 302, headers: { location: '/auth/callback?code=e2e-code&state=e2e-state' } });
      }

      const auth = req.headers()['authorization'];
      const token = auth?.startsWith('Bearer ') ? auth.slice('Bearer '.length) : null;
      const res = override?.({ method, path, body }) ?? (await fake.fetch(method, path, body, token));
      calls.push({ method, path, status: res.status, body });
      await route.fulfill({ status: res.status, contentType: 'application/json', body: JSON.stringify(res.data) });
    });

    // Guard: every /api request the page makes must be answered here. One
    // that escapes would reach a real server (or none) and pass unnoticed.
    const seen: string[] = [];
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.pathname.startsWith('/api/')) seen.push(`${r.method()} ${u.pathname}${u.search}`);
    });

    await use({
      calls,
      override: (fn) => (override = fn),
      count: (m, p) => calls.filter((c) => c.method === m && c.path.startsWith(p)).length,
    });

    const answered = calls.map((x) => `${x.method} /api${x.path}`);
    const escaped = seen.filter((s) => !answered.includes(s));
    expect(escaped, 'requests that escaped the fake API').toEqual([]);
  },

  // A session artifact instead of a login: QA never types credentials.
  // The session lives in a cookie the JS cannot read (issue #30); in mock
  // mode the client keeps its stand-in in sessionStorage (client.ts).
  loggedIn: async ({ page, api }, use) => {
    void api; // the interception must exist before the first request
    await page.addInitScript(([k, t]) => sessionStorage.setItem(k, t), [MOCK_SESSION_KEY, MOCK_TOKEN]);
    await use();
  },
});

export { expect };
