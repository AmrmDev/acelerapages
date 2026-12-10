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
