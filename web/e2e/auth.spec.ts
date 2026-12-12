import { MOCK_SESSION_KEY } from '../src/shared/api/client';
import { MOCK_TOKEN } from '../src/shared/api/mock';
import { expect, test } from './fixtures';

// Login is Discord-only and limited to AceleraDev guild members (README, discovery).
test.describe('acesso', () => {
  test('sem sessão, rotas protegidas mandam para o login; o livro da semana é público', async ({ page, api }) => {
    for (const path of ['/', '/sugerir', '/me']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
    }
    await page.goto('/livro-da-semana');
    await expect(page).toHaveURL(/\/livro-da-semana$/);
    await expect(page.getByRole('heading', { name: 'Dom Casmurro' }).first()).toBeVisible();
    expect(api.count('GET', '/me')).toBe(0); // no session, no protected call
  });

  test('login pelo Discord: o callback é chamado UMA vez e entra no feed', async ({ page, api }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Entrar com Discord' }).first().click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText(/Oi,/)).toBeVisible();
    // a Discord code is single-use: StrictMode must not spend it twice
    expect(api.count('GET', '/auth/discord/callback')).toBe(1);
    expect(api.calls.find((c) => c.path.startsWith('/auth/discord/callback'))?.path).toContain('code=e2e-code');
    expect(await page.evaluate((k) => sessionStorage.getItem(k), MOCK_SESSION_KEY)).toBe(MOCK_TOKEN);
    expect(await page.evaluate(() => localStorage.getItem('pages.token'))).toBeNull(); // the token never lands in localStorage (issue #30)
  });

  test('quem não está no servidor (403) vê "Ainda não é membro"', async ({ page, api }) => {
    api.override(({ path }) => (path.startsWith('/auth/discord/callback') ? { status: 403, data: { error: 'not a guild member' } } : undefined));
    await page.goto('/auth/callback?code=x&state=y');
    await expect(page.getByRole('heading', { name: 'Ainda não é membro' })).toBeVisible();
    await expect(page.getByText('servidor do AceleraDev no Discord')).toBeVisible();
    expect(api.count('GET', '/auth/discord/callback')).toBe(1); // the 403 came from the API, counted
    expect(await page.evaluate((k) => sessionStorage.getItem(k), MOCK_SESSION_KEY)).toBeNull();
  });

  test('Discord fora do ar (502)', async ({ page, api }) => {
    api.override(({ path }) => (path.startsWith('/auth/discord/callback') ? { status: 502, data: { error: 'discord error' } } : undefined));
    await page.goto('/auth/callback?code=x&state=y');
    await expect(page.getByRole('heading', { name: 'Não deu para falar com o Discord' })).toBeVisible();
    expect(await page.evaluate((k) => sessionStorage.getItem(k), MOCK_SESSION_KEY)).toBeNull();
  });

  test('login que passou dos 10 minutos (401 no callback) pede para começar de novo', async ({ page, api }) => {
    api.override(({ path }) => (path.startsWith('/auth/discord/callback') ? { status: 401, data: { error: 'unauthorized' } } : undefined));
    await page.goto('/auth/callback?code=x&state=velho');
    await expect(page.getByRole('heading', { name: 'O login expirou' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Começar de novo' })).toBeVisible();
    expect(await page.evaluate((k) => sessionStorage.getItem(k), MOCK_SESSION_KEY)).toBeNull();
  });

  test('link sem state não chama a API', async ({ page, api }) => {
    await page.goto('/auth/callback?code=x');
    await expect(page.getByRole('heading', { name: 'Link de login inválido' })).toBeVisible();
    expect(api.count('GET', '/auth/discord/callback')).toBe(0);
  });

  test('depois do login, volta para a página que a pessoa queria abrir', async ({ page, api }) => {
    await page.goto('/sugerir');
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole('button', { name: 'Entrar com Discord' }).first().click();
    await expect(page).toHaveURL(/\/sugerir$/);
    expect(api.count('GET', '/auth/discord/callback')).toBe(1);
  });

  test('caminho de volta para outro site é ignorado (sem open redirect)', async ({ page, api }) => {
    await page.goto('/livro-da-semana');
    await page.evaluate(() => sessionStorage.setItem('pages.returnTo', '//evil.example'));
    await page.goto('/auth/callback?code=e2e-code&state=e2e-state');
    await expect(page).toHaveURL(/localhost:\d+\/$/);
    expect(api.count('GET', '/auth/discord/callback')).toBe(1);
  });

  test('login cancelado no Discord não chama a API', async ({ page, api }) => {
    await page.goto('/auth/callback?error=access_denied');
    await expect(page.getByRole('heading', { name: 'Login cancelado' })).toBeVisible();
    expect(api.count('GET', '/auth/discord/callback')).toBe(0);
  });

  test('sessão expirada (401) limpa o token e volta para o login', async ({ page, api }) => {
    await page.addInitScript(([k, t]) => sessionStorage.setItem(k, t), [MOCK_SESSION_KEY, 'token-velho']);
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    expect(api.calls.some((c) => c.status === 401)).toBe(true); // the guard acted on a real 401
    expect(await page.evaluate((k) => sessionStorage.getItem(k), MOCK_SESSION_KEY)).toBeNull();
  });
});
