import { expect, test } from './fixtures';

test.beforeEach(async ({ loggedIn }) => void loggedIn);

test.describe('admin', () => {
  test('admin vê o painel com números da API e o item "Admin" no menu', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Admin' }).first().click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: /Organize o clube/ })).toBeVisible();
    await expect(page.getByText('Checklist da semana')).toBeVisible();
    await expect(page.getByText('Votação em andamento')).toBeVisible();
    // the ballot here is the same list GET /suggestions returns
    await expect(page.getByRole('listitem').filter({ hasText: 'Dom Casmurro' }).first()).toBeVisible();
  });

  test('ações sem rota na API ficam bloqueadas, explicam o motivo e não chamam nada', async ({ page, api }) => {
    await page.goto('/admin');
    const remove = page.getByRole('button', { name: 'Remover' }).first();
    await expect(remove).toBeDisabled();
    await expect(remove).toHaveAttribute('title', /A API ainda não tem essa rota/);
    const before = api.calls.length;
    await remove.click({ force: true });
    await page.getByRole('button', { name: 'Definir PDF e capa' }).click({ force: true });
    await page.waitForTimeout(300);
    expect(api.calls.slice(before).filter((c) => c.method !== 'GET')).toEqual([]);
  });

  test('membro comum não vê o menu nem o painel (role vem do GET /me)', async ({ page, api }) => {
    await page.goto('/');
    const me = await page.evaluate(() => fetch('/api/me', { headers: { Authorization: 'Bearer mock-token' } }).then((r) => r.json()));
    expect(me.user.role).toBe('admin'); // negative control: the override below is what changes it
    api.override(({ method, path }) => (method === 'GET' && path === '/me' ? { status: 200, data: { ...me, user: { ...me.user, role: 'member' } } } : undefined));
    await page.goto('/admin');
    await expect(page.getByText('Só quem organiza o clube vê esta página.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
    await expect(page.getByText('Checklist da semana')).toHaveCount(0);
  });
});
