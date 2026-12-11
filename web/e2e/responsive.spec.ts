import { MOCK_SESSION_KEY } from '../src/shared/api/client';
import { MOCK_TOKEN } from '../src/shared/api/mock';
import { expect, test } from './fixtures';

// Every screen, from a small phone to a wide monitor: nothing may stick out
// sideways (the classic mobile bug: the whole page scrolls left and right).
// Set QA_SHOTS=1 to also save a full-page screenshot of each case.
const SHOTS = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.QA_SHOTS;
const viewports = [
  { name: 'celular-320', width: 320, height: 640 },
  { name: 'celular-375', width: 375, height: 812 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'notebook-1024', width: 1024, height: 768 },
  { name: 'desktop-1440', width: 1440, height: 900 },
];

const screens = [
  { name: 'landing', path: '/login', session: false, ready: 'leia' },
  { name: 'livro-publico', path: '/livro-da-semana', session: false, ready: 'Votação da semana' },
  { name: '404', path: '/nao-existe', session: false, ready: 'Página 404' },
  { name: 'feed', path: '/', session: true, ready: 'Oi, Rafa' },
  { name: 'livro', path: '/livro-da-semana', session: true, ready: 'Votação da semana' },
  { name: 'sugerir', path: '/sugerir', session: true, ready: 'Por que ler esse?' },
  { name: 'perfil', path: '/me', session: true, ready: 'Resenhas' },
  { name: 'perfil-outro', path: '/users/u-2', session: true, ready: 'Marina Costa' },
  { name: 'admin', path: '/admin', session: true, ready: 'Checklist' },
];

/** Elements whose right edge passes the viewport (ignores ones inside a scroller or clipped). */
async function overflowing(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const clipped = (el: Element) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) return true;
      }
      return false;
    };
    const out: string[] = [];
    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > vw + 1 && !clipped(el)) {
        const id = el.id ? `#${el.id}` : '';
        const cls = typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/).slice(0, 3).join('.')}` : '';
        out.push(`${el.tagName.toLowerCase()}${id}${cls} → ${Math.round(r.right)}px (tela ${vw}px)`);
      }
    }
    return { scrollWidth: document.documentElement.scrollWidth, vw, offenders: out.slice(0, 8) };
  });
}

for (const vp of viewports) {
  test.describe(`responsivo ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    for (const s of screens) {
      test(`${s.name} não vaza para os lados`, async ({ page, api }) => {
        void api;
        if (s.session) await page.addInitScript(([k, t]) => sessionStorage.setItem(k, t), [MOCK_SESSION_KEY, MOCK_TOKEN]);
        await page.goto(s.path);
        await expect(page.getByText(s.ready).first()).toBeVisible();
        await page.waitForTimeout(400); // entrance animations settle
        const r = await overflowing(page);
        if (SHOTS) await page.screenshot({ path: `e2e-results/qa/${vp.name}/${s.name}.png`, fullPage: true });
        expect(r.offenders, `elementos passando da tela em ${s.path}`).toEqual([]);
        expect(r.scrollWidth, 'a página rola para os lados').toBeLessThanOrEqual(r.vw);
      });
    }
  });
}
