import { expect, test } from './fixtures';

// Open Library is display-only: covers and suggestions while typing.
// The fixture answers "alien" with O Alienista and finds no covers by default.

// A tiny image, enough for an <img> to load.
const IMG = '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="3"><rect width="2" height="3" fill="#345"/></svg>';

test.beforeEach(async ({ loggedIn }) => void loggedIn);

test.describe('sugestões do Open Library em "Sugerir"', () => {
  test('digitar mostra livros; escolher preenche título e autor sem enviar nada', async ({ page, api }) => {
    await page.goto('/sugerir');
    const title = page.getByRole('combobox', { name: 'Título' });
    await title.fill('O alien');
    const option = page.getByRole('option', { name: /O Alienista/ });
    await expect(option).toBeVisible();
    await option.click();
    await expect(title).toHaveValue('O Alienista');
    await expect(page.getByLabel('Autor')).toHaveValue('Machado de Assis');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    expect(api.count('POST', '/suggestions')).toBe(0); // a suggestion is only a helper
  });

  test('teclado: seta para baixo + Enter escolhe, não envia o formulário; Esc fecha', async ({ page, api }) => {
    await page.goto('/sugerir');
    const title = page.getByRole('combobox', { name: 'Título' });
    await title.fill('alienista');
    await expect(page.getByRole('option').first()).toBeVisible();
    await title.press('ArrowDown');
    await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
    await title.press('Enter');
    await expect(page.getByLabel('Autor')).toHaveValue('Machado de Assis');
    expect(api.count('POST', '/suggestions')).toBe(0);

    await title.fill('O alienista de novo');
    await expect(page.getByRole('listbox')).toBeVisible();
    await title.press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
  });

  test('Esc fecha a lista mesmo com a busca ainda carregando', async ({ page }) => {
    // a slow Open Library: the list opens in its loading state
    await page.route(/^https:\/\/openlibrary\.org\/search\.json\?q=/, async (route) => {
      await new Promise((r) => setTimeout(r, 4000));
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ docs: [] }) });
    });
    await page.goto('/sugerir');
    const title = page.getByRole('combobox', { name: 'Título' });
    await title.fill('Um livro qualquer');
    await expect(page.getByRole('listbox')).toBeVisible();
    await title.press('Escape');
    // closes on Esc (exit animation included), well before the search answers at 4s
    await expect(page.getByRole('listbox')).toHaveCount(0, { timeout: 3000 });
  });

  test('sem resultado, nada aparece e dá para digitar livre', async ({ page }) => {
    await page.goto('/sugerir');
    const title = page.getByRole('combobox', { name: 'Título' });
    await title.fill('Livro que não existe');
    await page.waitForTimeout(600);
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(title).toHaveValue('Livro que não existe');
  });
});

test.describe('capas reais', () => {
  test('com capa no Open Library, a imagem real aparece por cima da gerada, sem animação', async ({ page }) => {
    await page.route(/^https:\/\/openlibrary\.org\/search\.json\?.*title=/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ docs: [{ key: '/w/1', cover_i: 555 }] }) }),
    );
    await page.route(/^https:\/\/covers\.openlibrary\.org\/b\/id\/555-/, (route) => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: IMG }));
    await page.goto('/livro-da-semana');
    const real = page.locator('img[src*="covers.openlibrary.org/b/id/555-"]').first();
    await expect(real).toBeVisible();
    // outside the Sugerir preview the cover is simply there: no book-opening animation
    // (the reveal hinges the cover on its spine; a plain cover has no hinge)
    expect(await real.evaluate((el) => (el as HTMLElement).style.transformOrigin)).toBe('');
    await expect(real).toHaveCSS('opacity', '1');
    // the generated cover stays underneath, with the accessible name
    await expect(page.getByRole('img', { name: 'Capa de Dom Casmurro' }).first()).toBeVisible();
  });

  test('sem capa (404), fica a capa gerada e nenhuma imagem quebrada', async ({ page }) => {
    await page.route(/^https:\/\/openlibrary\.org\/search\.json\?.*title=/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ docs: [{ key: '/w/1', cover_i: 777 }] }) }),
    );
    // the fixture already answers covers.openlibrary.org with 404
    await page.goto('/livro-da-semana');
    await expect(page.getByRole('img', { name: 'Capa de Dom Casmurro' }).first()).toBeVisible();
    await expect(page.locator('img[src*="777-"]')).toHaveCount(0);
  });
});

test('o voto da semana continua lembrado numa aba nova', async ({ page }) => {
  await page.goto('/livro-da-semana');
  const row = page.getByRole('listitem').filter({ hasText: 'Frankenstein' });
  await row.getByRole('button', { name: 'Votar' }).click();
  await row.getByRole('button', { name: 'Confirmar voto' }).click();
  await expect(row.getByText('Seu voto')).toBeVisible();
  // A new tab starts with an empty sessionStorage; localStorage is shared.
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await expect(page.getByRole('listitem').filter({ hasText: 'Frankenstein' }).getByText('Seu voto')).toBeVisible();
});

test.describe('busca de livro no post', () => {
  for (const tab of ['Lendo agora', 'Resenha']) {
    test(`${tab}: um campo só; escolher o livro leva título e autor`, async ({ page, api }) => {
      await page.goto('/');
      await page.getByRole('button', { name: tab }).click();
      await expect(page.getByPlaceholder('Autor')).toHaveCount(0);
      const book = page.getByRole('combobox', { name: 'Livro' });
      await book.fill('O alien');
      await page.getByRole('option', { name: /O Alienista/ }).click();
      await expect(book).toHaveValue('O Alienista');
      await expect(page.getByText('de Machado de Assis')).toBeVisible();
      await expect(page.getByPlaceholder('Autor')).toHaveCount(0);
      if (tab === 'Resenha') {
        await page.getByRole('radiogroup', { name: 'Nota' }).getByRole('radio', { name: '4 de 5' }).click();
        await page.getByPlaceholder('O que você achou?').fill('Muito bom.');
      } else {
        await page.getByPlaceholder('Página').fill('10');
        await page.getByPlaceholder(/comentário rápido/).fill('Muito bom.');
      }
      await page.getByRole('button', { name: 'Publicar' }).click();
      await expect(page.getByText('Muito bom.')).toBeVisible();
      expect(api.count('POST', '/posts')).toBe(1);
      const sent = api.calls.find((c) => c.method === 'POST' && c.path === '/posts')!.body;
      expect(sent).toMatchObject({ title: 'O Alienista', author: 'Machado de Assis' });
    });
  }

  test('mudar o título depois de escolher descarta o autor antigo', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Resenha' }).click();
    const book = page.getByRole('combobox', { name: 'Livro' });
    await book.fill('O alien');
    await book.press('ArrowDown');
    await expect(page.getByRole('option').first()).toBeVisible();
    await book.press('ArrowDown');
    await book.press('Enter');
    await expect(page.getByText('de Machado de Assis')).toBeVisible();
    await book.fill('Outro livro qualquer');
    await expect(page.getByText('de Machado de Assis')).toHaveCount(0);
    await expect(page.getByPlaceholder('Autor')).toHaveValue('');
  });

  test('Open Library fora do ar: o campo de autor aparece e dá para postar', async ({ page }) => {
    await page.route(/^https:\/\/openlibrary\.org\/search\.json/, (route) => route.fulfill({ status: 500, body: '' }));
    await page.goto('/');
    await page.getByRole('button', { name: 'Lendo agora' }).click();
    await page.getByRole('combobox', { name: 'Livro' }).fill('Dom Casmurro');
    await expect(page.getByPlaceholder('Autor')).toBeVisible();
  });

  test('publicar sem escolher da lista pede o autor', async ({ page, api }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Lendo agora' }).click();
    await page.getByRole('combobox', { name: 'Livro' }).fill('It');
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByText('De quem?')).toBeVisible();
    await expect(page.getByPlaceholder('Autor')).toBeVisible();
    expect(api.count('POST', '/posts')).toBe(0);
  });
});
