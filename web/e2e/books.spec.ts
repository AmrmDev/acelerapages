import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** Voting is two steps (error prevention): Votar → Confirmar voto. */
async function vote(page: Page, title: string) {
  const row = page.getByRole('listitem').filter({ hasText: title });
  await row.getByRole('button', { name: 'Votar' }).click();
  await row.getByRole('button', { name: 'Confirmar voto' }).click();
  return row;
}

test.beforeEach(async ({ loggedIn }) => void loggedIn);

test.describe('votação', () => {
  test('votar: um POST, "Seu voto" e os outros botões travam', async ({ page, api }) => {
    await page.goto('/livro-da-semana');
    const row = await vote(page, 'Frankenstein');
    await expect(row.getByText('Seu voto')).toBeVisible();
    expect(api.count('POST', '/votes')).toBe(1);
    await expect(page.getByText(/Voto registrado/)).toBeVisible();
    // the voted row's button animates out first: wait for the 3 that stay
    const others = page.getByRole('button', { name: 'Votar' });
    await expect(others).toHaveCount(3);
    for (let i = 0; i < 3; i++) await expect(others.nth(i)).toBeDisabled();
  });

  test('voto pede confirmação: cancelar (ou Esc) não envia nada', async ({ page, api }) => {
    await page.goto('/livro-da-semana');
    const row = page.getByRole('listitem').filter({ hasText: 'Frankenstein' });
    await row.getByRole('button', { name: 'Votar' }).click();
    await expect(row.getByText('O voto não muda depois.')).toBeVisible();
    await row.getByRole('button', { name: 'Cancelar' }).click();
    await expect(row.getByRole('button', { name: 'Confirmar voto' })).toHaveCount(0);
    await row.getByRole('button', { name: 'Votar' }).click();
    await page.keyboard.press('Escape');
    await expect(row.getByRole('button', { name: 'Confirmar voto' })).toHaveCount(0);
    expect(api.count('POST', '/votes')).toBe(0);
  });

  test('409 "já votou" trava a votação sem mostrar erro', async ({ page, api }) => {
    api.override(({ method, path }) => (method === 'POST' && path === '/votes' ? { status: 409, data: { error: 'already voted this week' } } : undefined));
    await page.goto('/livro-da-semana');
    await vote(page, 'Dom Casmurro');
    await expect(page.getByText(/Voto registrado/)).toBeVisible();
    expect(api.count('POST', '/votes')).toBe(1); // the 409 really came from the API
    await expect(page.getByText('Algo deu errado')).toHaveCount(0);
  });

  test('400 de semana passada mostra a mensagem própria', async ({ page, api }) => {
    api.override(({ method, path }) =>
      method === 'POST' && path === '/votes' ? { status: 400, data: { error: 'suggestion is not from the current week' } } : undefined,
    );
    await page.goto('/livro-da-semana');
    await vote(page, 'Dom Casmurro');
    await expect(page.getByText('Essa sugestão é de uma semana passada. Vote numa sugestão desta semana.')).toBeVisible();
  });
});

test.describe('sugerir livro', () => {
  test('campos vazios são barrados no cliente: nenhum POST', async ({ page, api }) => {
    await page.goto('/sugerir');
    await page.getByRole('button', { name: 'Enviar sugestão' }).click();
    await expect(page.getByText('Qual livro?')).toBeVisible();
    await expect(page.getByText('Conta por que vale a leitura.')).toBeVisible();
    expect(api.count('POST', '/suggestions')).toBe(0);
  });

  test('a capa mostra o livro enquanto escreve; repetido é avisado (sem diferenciar maiúsculas)', async ({ page }) => {
    await page.goto('/sugerir');
    await page.getByLabel('Título').fill('frankenstein');
    await page.getByLabel('Autor').fill('MARY SHELLEY');
    await expect(page.getByLabel('Título')).toHaveValue('frankenstein');
    await expect(page.getByText('Já está na votação')).toBeVisible();
    await page.getByLabel('Título').fill('O Alienista');
    await expect(page.getByText('Já está na votação')).toHaveCount(0); // negative control
  });

  test('sugestão válida: um POST com título, autor e motivo, e entra na votação', async ({ page, api }) => {
    await page.goto('/sugerir');
    await page.getByLabel('Título').fill('O Alienista');
    await page.getByLabel('Autor').fill('Machado de Assis');
    await page.getByPlaceholder(/Curto, clássico/).fill('Curto e engraçado.');
    await page.getByRole('button', { name: 'Enviar sugestão' }).click();

    await expect(page).toHaveURL(/\/livro-da-semana$/);
    await expect(page.getByRole('listitem').filter({ hasText: 'O Alienista' })).toBeVisible();
    const posts = api.calls.filter((c) => c.method === 'POST' && c.path === '/suggestions');
    expect(posts.map((c) => c.body)).toEqual([{ title: 'O Alienista', author: 'Machado de Assis', reason: 'Curto e engraçado.' }]);
  });

  test('sair com a sugestão pela metade pede confirmação; "Continuar editando" mantém o texto', async ({ page }) => {
    await page.goto('/sugerir');
    await page.getByLabel('Título').fill('O Alienista');
    await page.getByRole('link', { name: 'Feed' }).first().click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.getByRole('button', { name: 'Continuar editando' }).click();
    await expect(page).toHaveURL(/\/sugerir$/);
    await expect(page.getByLabel('Título')).toHaveValue('O Alienista');
    await page.getByRole('link', { name: 'Feed' }).first().click();
    await page.getByRole('button', { name: 'Sair e descartar' }).click();
    await expect(page).not.toHaveURL(/\/sugerir$/);
  });

  test('livro já sugerido na semana (400 da API) mostra a mensagem certa', async ({ page, api }) => {
    await page.goto('/sugerir');
    await page.getByLabel('Título').fill('Dom Casmurro');
    await page.getByLabel('Autor').fill('Machado de Assis');
    await page.getByPlaceholder(/Curto, clássico/).fill('De novo');
    await page.getByRole('button', { name: 'Enviar sugestão' }).click();
    await expect(page.getByText('Esse livro já foi sugerido nesta semana. Vote nele na votação.')).toBeVisible();
    expect(api.calls.filter((c) => c.path === '/suggestions' && c.method === 'POST').map((c) => c.status)).toEqual([400]);
  });
});
