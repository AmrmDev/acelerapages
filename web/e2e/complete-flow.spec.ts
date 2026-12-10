import { expect, test } from './fixtures';

test('fluxo completo: login, leitura, resenha, sugestão, voto, livro da semana e streak', async ({ page, api }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Entrar com Discord' }).first().click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(/Oi,/)).toBeVisible();
  expect(api.count('GET', '/auth/discord/callback')).toBe(1);

  await expect(page.getByText('Faltam 3 para o recorde de 9.')).toBeVisible();
  await page.getByRole('button', { name: 'Lendo agora' }).click();
  await page.getByPlaceholder('Livro').fill('Frankenstein');
  await page.getByPlaceholder('Autor').fill('Mary Shelley');
  await page.getByPlaceholder('Página').fill('42');
  await page.getByPlaceholder(/comentário rápido/).fill('Começando a leitura.');
  await page.getByRole('button', { name: 'Publicar' }).click();
  await expect(page.getByText('Começando a leitura.')).toBeVisible();
  await expect(page.getByText('Faltam 2 para o recorde de 9.')).toBeVisible();

  await page.getByRole('button', { name: 'Resenha' }).click();
  await page.getByPlaceholder('Livro').fill('O Cortiço');
  await page.getByPlaceholder('Autor').fill('Aluísio Azevedo');
  await page.getByRole('radiogroup', { name: 'Nota' }).getByRole('radio', { name: '4 de 5' }).click();
  await page.getByPlaceholder('O que você achou?').fill('Uma leitura marcante.');
  await page.getByRole('button', { name: 'Publicar' }).click();
  await expect(page.getByText('Uma leitura marcante.')).toBeVisible();

  await page.goto('/sugerir');
  await page.getByLabel('Título').fill('O Alienista');
  await page.getByLabel('Autor').fill('Machado de Assis');
  await page.getByPlaceholder(/Curto, clássico/).fill('Uma leitura curta para o clube.');
  await page.getByRole('button', { name: 'Enviar sugestão' }).click();
  await expect(page).toHaveURL(/\/livro-da-semana$/);
  const suggestion = page.getByRole('listitem').filter({ hasText: 'O Alienista' });
  await expect(suggestion).toBeVisible();
  await suggestion.getByRole('button', { name: 'Votar' }).click();
  await suggestion.getByRole('button', { name: 'Confirmar voto' }).click();
  await expect(suggestion.getByText('Seu voto')).toBeVisible();

  await page.goto('/livro-da-semana');
  await expect(page.getByText('Livro da semana').first()).toBeVisible();
  await expect(page.getByText('O Alienista').first()).toBeVisible();
  expect(api.count('GET', '/book-of-the-week')).toBeGreaterThan(0);

  const posts = api.calls.filter((call) => call.method === 'POST' && call.path === '/posts');
  expect(posts.map((call) => (call.body as { type: string }).type)).toEqual(['reading', 'review']);
  expect((posts[1]!.body as { rating: number }).rating).toBe(4);
  expect(api.count('POST', '/suggestions')).toBe(1);
  expect(api.count('POST', '/votes')).toBe(1);
  expect(api.calls.some((call) => call.method === 'GET' && call.path === '/streak/me')).toBe(true);
});
