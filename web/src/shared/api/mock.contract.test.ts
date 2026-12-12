import { beforeEach, describe, expect, it } from 'vitest';
import { MOCK_TOKEN, createMockApi } from './mock';

/**
 * The fake API backs `dev:mock` and the e2e suite, so it must keep the Go
 * API's rules. Each case gets a fresh instance (own seed, own state).
 * Writes are re-read through the API, never trusted from the echo.
 */
let api: ReturnType<typeof createMockApi>;
const call = (method: string, path: string, body?: unknown, token: string | null = MOCK_TOKEN) =>
  api.fetch(method, path, body, token) as Promise<{ status: number; data: any }>;

beforeEach(() => {
  api = createMockApi({ latency: false });
});

describe('auth', () => {
  it('protected routes answer 401 without the token, public ones do not', async () => {
    expect((await call('GET', '/me', undefined, null)).status).toBe(401);
    expect((await call('GET', '/me', undefined, 'forged')).status).toBe(401);
    expect((await call('GET', '/book-of-the-week', undefined, null)).status).toBe(200);
  });
  it('callback needs a code', async () => {
    expect((await call('GET', '/auth/discord/callback?state=s', undefined, null)).status).toBe(400);
    const ok = await call('GET', '/auth/discord/callback?code=c&state=s', undefined, null);
    expect(ok.status).toBe(200);
    expect(ok.data.token).toBe(MOCK_TOKEN);
  });
  it('unknown route is 404 (negative control for the router)', async () => {
    expect((await call('GET', '/nao-existe')).status).toBe(404);
  });
});

describe('votes: one per user per ISO week', () => {
  it('first vote 201, second 409, and only one vote is stored', async () => {
    const { data } = await call('GET', '/suggestions');
    const [a, b] = data.suggestions;
    const before = a.vote_count;
    expect((await call('POST', '/votes', { suggestion_id: a.id })).status).toBe(201);
    const again = await call('POST', '/votes', { suggestion_id: b.id });
    expect(again.status).toBe(409);
    expect(again.data.error).toBe('already voted this week');
    const after = (await call('GET', '/suggestions')).data.suggestions;
    expect(after.find((s: any) => s.id === a.id).vote_count).toBe(before + 1);
    expect(after.find((s: any) => s.id === b.id).vote_count).toBe(b.vote_count);
  });
  it('unknown suggestion is 404', async () => {
    expect((await call('POST', '/votes', { suggestion_id: 'nope' })).status).toBe(404);
  });
  it('a past-week suggestion is 400 "suggestion is not from the current week"', async () => {
    const week = (await call('GET', '/book-of-the-week')).data.week as string;
    const [y, w] = week.split('-W').map(Number) as [number, number];
    const prev = w > 1 ? `${y}-W${String(w - 1).padStart(2, '0')}` : null;
    const past = (await call('GET', `/suggestions?week=${prev}`)).data.suggestions;
    expect(past.length).toBeGreaterThan(0); // the case exists: the check below is not vacuous
    const r = await call('POST', '/votes', { suggestion_id: past[0].id });
    expect(r.status).toBe(400);
    expect(r.data.error).toBe('suggestion is not from the current week');
  });
});

describe('suggestions', () => {
  it('needs title, author and reason', async () => {
    expect((await call('POST', '/suggestions', { title: 'X', author: 'Y', reason: ' ' })).status).toBe(400);
  });
  it('the same book only once per week (by title + author)', async () => {
    const body = { title: 'O Alienista', author: 'Machado de Assis', reason: 'Curto' };
    expect((await call('POST', '/suggestions', body)).status).toBe(201);
    expect((await call('POST', '/suggestions', { ...body, reason: 'outro motivo' })).status).toBe(400);
    const list = (await call('GET', '/suggestions')).data.suggestions;
    expect(list.filter((s: any) => s.book.title === 'O Alienista')).toHaveLength(1);
  });
});

describe('posts', () => {
  const book = { title: 'Dom Casmurro', author: 'Machado de Assis' };
  it.each([
    ['review without rating', { ...book, type: 'review', text: 'ok' }],
    ['review rating 6', { ...book, type: 'review', text: 'ok', rating: 6 }],
    ['reading without page or chapter', { ...book, type: 'reading', text: 'ok' }],
    ['blank text', { ...book, type: 'review', text: '  ', rating: 3 }],
    ['unknown type', { ...book, type: 'quote', text: 'ok' }],
  ])('400 for %s', async (_, body) => {
    expect((await call('POST', '/posts', body)).status).toBe(400);
  });
  it('a valid post shows up first in the feed', async () => {
    const r = await call('POST', '/posts', { ...book, type: 'reading', text: 'capítulo novo', chapter: 'XL' });
    expect(r.status).toBe(201);
    const feed = (await call('GET', '/feed?type=reading&limit=1')).data.posts;
    expect(feed[0].id).toBe(r.data.id);
  });
  it('feed: type filter and limit up to 100', async () => {
    const reviews = (await call('GET', '/feed?type=review&limit=100')).data.posts;
    expect(reviews.length).toBeGreaterThan(0);
    expect(reviews.every((p: any) => p.type === 'review')).toBe(true);
    expect((await call('GET', '/feed?type=bogus')).status).toBe(400);
  });
});

describe('comments and likes (#55)', () => {
  it('a comment is created (201), listed oldest first, and counted on the feed', async () => {
    const feed = (await call('GET', '/feed?limit=100')).data.posts;
    const post = feed.find((p: any) => p.comment_count === 0);
    expect(post).toBeDefined();
    const created = await call('POST', `/posts/${post.id}/comments`, { body: '  Concordo demais! ' });
    expect(created.status).toBe(201);
    expect(created.data.body).toBe('Concordo demais!');
    expect(created.data.author_name).toBe('Rafa Lima');
    const list = (await call('GET', `/posts/${post.id}/comments`)).data.comments;
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(created.data.id);
    const again = (await call('GET', '/feed?limit=100')).data.posts.find((p: any) => p.id === post.id);
    expect(again.comment_count).toBe(1);
  });
  it('blank or >1000 chars is 400; unknown post is 404', async () => {
    const post = (await call('GET', '/feed?limit=1')).data.posts[0];
    expect((await call('POST', `/posts/${post.id}/comments`, { body: '   ' })).status).toBe(400);
    expect((await call('POST', `/posts/${post.id}/comments`, { body: 'x'.repeat(1001) })).status).toBe(400);
    expect((await call('POST', '/posts/nope/comments', { body: 'ok' })).status).toBe(404);
    expect((await call('GET', '/posts/nope/comments')).status).toBe(404);
  });
  it('the author deletes their own comment; unknown comment is 404', async () => {
    const post = (await call('GET', '/feed?limit=1')).data.posts[0];
    const created = await call('POST', `/posts/${post.id}/comments`, { body: 'para apagar' });
    expect((await call('DELETE', `/posts/${post.id}/comments/nope`)).status).toBe(404);
    expect((await call('DELETE', `/posts/${post.id}/comments/${created.data.id}`)).status).toBe(204);
    const list = (await call('GET', `/posts/${post.id}/comments`)).data.comments;
    expect(list.find((c: any) => c.id === created.data.id)).toBeUndefined();
  });
  it('like twice stays liked once; unlike is idempotent; counts and liked_by_me follow', async () => {
    const post = (await call('GET', '/feed?limit=100')).data.posts.find((p: any) => !p.liked_by_me);
    const before = post.like_count;
    expect((await call('POST', `/posts/${post.id}/like`, {})).status).toBe(200);
    expect((await call('POST', `/posts/${post.id}/like`, {})).status).toBe(200);
    let after = (await call('GET', `/posts/${post.id}`)).data;
    expect(after.like_count).toBe(before + 1);
    expect(after.liked_by_me).toBe(true);
    expect((await call('DELETE', `/posts/${post.id}/like`)).status).toBe(200);
    expect((await call('DELETE', `/posts/${post.id}/like`)).status).toBe(200);
    after = (await call('GET', `/posts/${post.id}`)).data;
    expect(after.like_count).toBe(before);
    expect(after.liked_by_me).toBe(false);
  });
  it('like and comments on an unknown post are 404', async () => {
    expect((await call('POST', '/posts/nope/like', {})).status).toBe(404);
    expect((await call('DELETE', '/posts/nope/like')).status).toBe(404);
  });
});

describe('streak (America/Sao_Paulo days)', () => {
  it('posting today extends the current streak by one', async () => {
    const before = (await call('GET', '/streak/me')).data;
    await call('POST', '/posts', { title: 'X', author: 'Y', type: 'reading', text: 'hoje', page: 1 });
    const after = (await call('GET', '/streak/me')).data;
    expect(after.current).toBe(before.current + 1);
  });
  it('voting also counts as activity', async () => {
    const before = (await call('GET', '/streak/me')).data.current;
    const s = (await call('GET', '/suggestions')).data.suggestions[0];
    await call('POST', '/votes', { suggestion_id: s.id });
    expect((await call('GET', '/streak/me')).data.current).toBe(before + 1);
  });
  it('a second activity the same day does not count twice', async () => {
    const post = { title: 'X', author: 'Y', type: 'reading', text: 'hoje', page: 1 };
    await call('POST', '/posts', post);
    const once = (await call('GET', '/streak/me')).data.current;
    await call('POST', '/posts', post);
    expect((await call('GET', '/streak/me')).data.current).toBe(once);
  });
});

describe('book of the week', () => {
  it('is the most voted suggestion of the current week', async () => {
    const top = (await call('GET', '/book-of-the-week')).data;
    const list = (await call('GET', '/suggestions')).data.suggestions;
    const max = Math.max(...list.map((s: any) => s.vote_count));
    expect(top.votes).toBe(max);
    expect(top.suggestion.vote_count).toBe(max);
  });
});

describe('profile', () => {
  it('PATCH /me changes bio and photo, re-read by GET /me', async () => {
    await call('PATCH', '/me', { bio: 'nova bio', photo_url: 'https://example.com/a.png' });
    const me = (await call('GET', '/me')).data;
    expect(me.user.bio).toBe('nova bio');
    expect(me.user.photo_url).toBe('https://example.com/a.png');
  });
  it('unknown user is 404', async () => {
    expect((await call('GET', '/users/ninguem')).status).toBe(404);
  });
});
