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

test.describe('redes sociais', () => {
  test('salvar por link ou @usuário mostra os links no perfil', async ({ page }) => {
    await page.goto('/me');
    await expect(page.getByRole('list', { name: 'Redes sociais' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Editar perfil' }).click();
    await page.getByLabel('Instagram').fill('@rafa.lima');
    await page.getByLabel('LinkedIn').fill('https://www.linkedin.com/in/rafa-lima/');
    await page.getByLabel('GitHub').fill('rafalima');
    await page.getByRole('button', { name: 'Salvar' }).click();

    await expect(page.getByRole('link', { name: 'Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/rafa.lima');
    await page.reload();
    await expect(page.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/rafa-lima');
    await expect(page.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/rafalima');
    // each network in its brand colors: Instagram's gradient, LinkedIn's blue
    await expect(page.getByRole('link', { name: 'Instagram' })).toHaveCSS('background-image', /linear-gradient/);
    await expect(page.getByRole('link', { name: 'LinkedIn' })).toHaveCSS('background-color', 'rgb(10, 102, 194)');
  });

  test('link de outro site é barrado: nenhum PATCH', async ({ page, api }) => {
    await page.goto('/me');
    await page.getByRole('button', { name: 'Editar perfil' }).click();
    await page.getByLabel('GitHub').fill('https://outro-site.com/rafa');
    await expect(page.getByText('Use seu usuário ou o link do seu perfil no GitHub')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    expect(api.count('PATCH', '/me')).toBe(0);
  });

  test('dá para ver as redes de outra pessoa, só as preenchidas', async ({ page }) => {
    await page.goto('/users/u-2');
    await expect(page.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/marinacodes');
    await expect(page.getByRole('link', { name: 'LinkedIn' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Instagram' })).toHaveCount(0);
  });
});
