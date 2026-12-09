import { expect, test } from './fixtures';

test.beforeEach(async ({ loggedIn }) => void loggedIn);

test.describe('perfil', () => {
  test('editar bio: um PATCH e o valor volta da API depois de recarregar', async ({ page, api }) => {
    await page.goto('/me');
    await page.getByRole('button', { name: 'Editar perfil' }).click();
    await page.getByLabel('Bio').fill('Lendo Machado em dezembro.');
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Lendo Machado em dezembro.')).toBeVisible();
    expect(api.count('PATCH', '/me')).toBe(1);

    await page.reload(); // re-read, not the echo
    await expect(page.getByText('Lendo Machado em dezembro.')).toBeVisible();
  });

  test('foto com link inválido é barrada: nenhum PATCH', async ({ page, api }) => {
    await page.goto('/me');
    await page.getByRole('button', { name: 'Editar perfil' }).click();
    await page.getByLabel('Foto (URL)').fill('minha-foto.png');
    await expect(page.getByText('Use um link que comece com http:// ou https://')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    expect(api.count('PATCH', '/me')).toBe(0);
  });

  test('perfil de outra pessoa não tem edição; mostra estante e sequência', async ({ page, api }) => {
    await page.goto('/users/u-2');
    await expect(page.getByRole('heading', { name: 'Marina Costa' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar perfil' })).toHaveCount(0);
    await expect(page.getByText('dias seguidos')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Estante' })).toBeVisible();
    expect(api.count('GET', '/users/u-2')).toBeGreaterThan(0);
  });
});

test.describe('navegação', () => {
  test('rota inexistente mostra a 404 (controle negativo do roteador)', async ({ page }) => {
    await page.goto('/isso-nao-existe');
    await expect(page.getByText('Essa página não existe.')).toBeVisible();
  });

  test('o tema escolhido sobrevive à recarga', async ({ page }) => {
    await page.goto('/');
    const dark = () => page.evaluate(() => document.documentElement.classList.contains('dark'));
    const before = await dark();
    await page.getByRole('button', { name: 'Alternar tema' }).first().click();
    expect(await dark()).toBe(!before);
    await page.reload();
    expect(await dark()).toBe(!before);
  });
});
