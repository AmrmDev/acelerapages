import { expect, test } from './fixtures';

test.beforeEach(async ({ loggedIn, page }) => {
  void loggedIn;
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Oi, Rafa/ })).toBeVisible();
});

test.describe('feed', () => {
  test('filtro Resenhas pede type=review e só mostra resenhas', async ({ page, api }) => {
    await page.getByRole('tab', { name: 'Resenhas' }).click();
    await expect.poll(() => api.calls.some((c) => c.path.startsWith('/feed?') && c.path.includes('type=review'))).toBe(true);
    const feed = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Feed' }) });
    await expect(feed.getByText('resenhou').first()).toBeVisible();
    await expect(feed.getByText('está lendo')).toHaveCount(0);
  });

  test('trocar a aba do feed (1ª vez, com a API lenta) não joga a página para cima', async ({ page, api }) => {
    // The bug only showed up the first time: the new tab isn't cached, so the list waits on the API.
    // Slow the first request of each new filter so the wait is always visible to the test.
    await page.route(
      (u) => u.pathname === '/api/feed' && u.searchParams.has('type'),
      async (route) => {
        await new Promise((r) => setTimeout(r, 600));
        await route.fallback();
      },
    );
    const tabs = page.getByRole('tablist').filter({ has: page.getByRole('tab', { name: 'Resenhas' }) });
    await tabs.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 120));
    const before = await page.evaluate(() => window.scrollY);
    expect(before).toBeGreaterThan(300); // we really are scrolled down (negative control for the measure)

    // Record the lowest scroll position on every frame while the tab switches.
    await page.evaluate(() => {
      const w = window as unknown as { __minY: number; __stop: boolean };
      w.__minY = window.scrollY;
      w.__stop = false;
      const tick = () => {
        w.__minY = Math.min(w.__minY, window.scrollY);
        if (!w.__stop) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    for (const name of ['Resenhas', 'Lendo']) {
      await page.getByRole('tab', { name, exact: true }).click();
      await expect(page.getByRole('tab', { name, exact: true })).toHaveAttribute('aria-selected', 'true');
      await expect.poll(() => api.calls.filter((c) => c.path.startsWith('/feed?') && c.path.includes(`type=${name === 'Lendo' ? 'reading' : 'review'}`)).length).toBeGreaterThan(0);
      await page.waitForTimeout(900); // loading + enter animation
    }

    const minY = await page.evaluate(() => {
      const w = window as unknown as { __minY: number; __stop: boolean };
      w.__stop = true;
      return w.__minY;
    });
    expect(minY).toBeGreaterThanOrEqual(before - 2);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(before - 2);
  });

  test('primeira carga: mostra o carregador (anunciado) e depois os posts; trocar de aba mantém a lista', async ({ page }) => {
    await page.route(
      (u) => u.pathname === '/api/feed',
      async (route) => {
        await new Promise((r) => setTimeout(r, 800));
        await route.fallback();
      },
    );
    await page.reload(); // empty cache: the feed really waits on the API
    const loader = page.getByRole('status').filter({ hasText: 'Abrindo o feed…' });
    await expect(loader).toBeVisible();
    await expect(page.getByText('está lendo').first()).toBeVisible();
    await expect(loader).toHaveCount(0);

    await page.getByRole('tab', { name: 'Resenhas' }).click();
    // no loader on a tab switch: the old list stays, marked busy, until the new one arrives
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(1);
    await expect(loader).toHaveCount(0);
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  });

  test('"lendo agora" sem página nem capítulo é barrado no cliente: nenhum POST', async ({ page, api }) => {
    await page.getByRole('button', { name: 'Lendo agora' }).click();
    await page.getByPlaceholder('Livro').fill('Dom Casmurro');
    await page.getByPlaceholder('Autor').fill('Machado de Assis');
    await page.getByPlaceholder(/comentário rápido/).fill('Começando hoje');
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByText('Informe a página ou o capítulo.')).toBeVisible();
    expect(api.count('POST', '/posts')).toBe(0);
  });

  test('resenha sem nota é barrada: nenhum POST', async ({ page, api }) => {
    await page.getByRole('button', { name: 'Resenha' }).click();
    await page.getByPlaceholder('Livro').fill('O Cortiço');
    await page.getByPlaceholder('Autor').fill('Aluísio Azevedo');
    await page.getByPlaceholder('O que você achou?').fill('Forte.');
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByText('Dê uma nota de 1 a 5.')).toBeVisible();
    expect(api.count('POST', '/posts')).toBe(0);
  });

  test('postar leitura: um POST, aparece no feed e a sequência sobe de 6 para 7', async ({ page, api }) => {
    await expect(page.getByText('Faltam 3 para o recorde de 9.')).toBeVisible(); // before
    await page.getByRole('button', { name: 'Lendo agora' }).click();
    await page.getByPlaceholder('Livro').fill('Frankenstein');
    await page.getByPlaceholder('Autor').fill('Mary Shelley');
    await page.getByPlaceholder('Página').fill('42');
    await page.getByPlaceholder(/comentário rápido/).fill('A criatura fala melhor que o criador');
    await page.getByRole('button', { name: 'Publicar' }).click();

    await expect(page.getByText('A criatura fala melhor que o criador')).toBeVisible();
    expect(api.count('POST', '/posts')).toBe(1);
    const sent = api.calls.find((c) => c.method === 'POST' && c.path === '/posts')!.body as Record<string, unknown>;
    expect(sent).toMatchObject({ type: 'reading', title: 'Frankenstein', author: 'Mary Shelley', page: 42 });
    await expect(page.getByText('Faltam 2 para o recorde de 9.')).toBeVisible(); // after: streak re-read from the API
  });

  test('resenha com nota 4 chega à API com rating 4', async ({ page, api }) => {
    await page.getByRole('button', { name: 'Resenha' }).click();
    await page.getByPlaceholder('Livro').fill('O Cortiço');
    await page.getByPlaceholder('Autor').fill('Aluísio Azevedo');
    await page.getByRole('radiogroup', { name: 'Nota' }).getByRole('radio', { name: '4 de 5' }).click();
    await page.getByPlaceholder('O que você achou?').fill('Forte e atual.');
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByText('Forte e atual.')).toBeVisible();
    expect(api.calls.filter((c) => c.method === 'POST' && c.path === '/posts').map((c) => (c.body as { rating: number }).rating)).toEqual([4]);
  });

  test('fixar no perfil envia currently_reading_book_id do post', async ({ page, api }) => {
    await page.getByRole('button', { name: 'Fixar no perfil' }).first().click();
    await expect(page.getByRole('button', { name: 'No seu perfil' }).first()).toBeVisible();
    const patch = api.calls.filter((c) => c.method === 'PATCH' && c.path === '/me');
    expect(patch).toHaveLength(1);
    expect(patch[0]!.body).toEqual({ currently_reading_book_id: 'b-1' }); // Rafa's own reading post is Dom Casmurro
  });

  test('curtir e comentar um post (#55)', async ({ page, api }) => {
    const card = page.locator('article').first();
    await card.getByRole('button', { name: 'Curtir' }).click();
    await expect(card.getByRole('button', { name: 'Descurtir' })).toBeVisible();
    await expect.poll(() => api.calls.some((c) => c.method === 'POST' && c.path.endsWith('/like'))).toBe(true);

    await card.getByRole('button', { name: 'Comentários' }).click();
    await card.getByPlaceholder('Escreva um comentário…').fill('Também estou nessa parte!');
    await card.getByRole('button', { name: 'Enviar' }).click();
    await expect(card.getByText('Também estou nessa parte!')).toBeVisible();
    expect(
      api.calls.some(
        (c) => c.method === 'POST' && c.path.endsWith('/comments') && (c.body as { body: string }).body === 'Também estou nessa parte!',
      ),
    ).toBe(true);
  });
});

test.describe('fotos dos autores', () => {
  const PHOTO = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#5865f2"/></svg>';

  test('feed e "Lendo agora" mostram a foto de cada pessoa, não só a minha', async ({ page }) => {
    await page.route(/^https:\/\/cdn\.discordapp\.com\//, (route) => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: PHOTO }));
    await page.reload();
    // Marina is not the signed-in user: her photo comes from her profile
    const marina = page.locator('span[title="Marina Costa"] img');
    await expect(marina.first()).toBeVisible();
    expect(await marina.count()).toBeGreaterThan(1); // "Lendo agora" and her posts
  });

  test('foto que não carrega (link velho) vira as iniciais', async ({ page }) => {
    await page.route(/^https:\/\/cdn\.discordapp\.com\//, (route) => route.fulfill({ status: 404, body: '' }));
    await page.reload();
    const marina = page.locator('span[title="Marina Costa"]').first();
    await expect(marina).toHaveText('MC');
    await expect(marina.locator('img')).toHaveCount(0);
  });
});
