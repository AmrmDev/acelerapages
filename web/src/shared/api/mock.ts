/**
 * In-memory fake of the Go API, enabled with VITE_USE_MOCKS=true
 * (`npm run dev:mock`). Same routes, same JSON shapes and the same rules
 * as the backend, so screens can be built and reviewed without Postgres or
 * a Discord app:
 *   - one vote per user per ISO week (409), same book once per week (400),
 *     no votes on past-week suggestions (400)
 *   - review needs text + rating 1..5; reading needs text + page or chapter
 *   - post and vote record reading activity; streak counts consecutive days
 *     up to today (or yesterday, if nothing yet today)
 *   - book of the week = most voted suggestion of the current week
 *   - comments are flat replies, body 1..1000 chars, only the author (or
 *     an admin) deletes; one like per user per post, like/unlike idempotent
 * Days and weeks follow America/Sao_Paulo, like the API.
 * Like the real API, the feed carries user_name but no photo, and a
 * created post comes back without the denormalized names.
 * State lives in memory and resets on reload.
 */
import type { User } from '@/modules/auth/model/types';
import type { Post, PostComment, PostType } from '@/modules/feed/model/types';
import type { Book, Suggestion } from '@/modules/books/model/types';
import { isoWeek, localDay } from '@/shared/lib/time';
import { SOCIAL_NETWORKS, isValidHandle } from '@/modules/profile/model/social';

type Res = { status: number; data: unknown };

export const MOCK_TOKEN = 'mock-token';

/**
 * A fresh, isolated copy of the fake API (its own seed and state). The dev
 * mock uses one shared instance; tests create one per case. `latency` adds
 * the 180–400 ms delay that makes loading states visible in dev.
 */
export function createMockApi({ latency = true }: { latency?: boolean } = {}) {
  const DAY = 86400000;
  const now = () => new Date();
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
  let seq = 1000;
  const uuid = () => `mock-${++seq}`;
  const avatar = (n: number) => `https://cdn.discordapp.com/embed/avatars/${n % 6}.png`;

  // ---------- seed ----------


  const ME_ID = 'u-me';

  const users: User[] = [
    { id: ME_ID, name: 'Rafa Lima', discord_username: 'rafalima' },
    { id: 'u-2', name: 'Marina Costa', discord_username: 'marinacodes' },
    { id: 'u-3', name: 'Diego Alves', discord_username: 'diegoalves' },
    { id: 'u-4', name: 'Júlia Prado', discord_username: 'juprado' },
    { id: 'u-5', name: 'Caio Mendes', discord_username: 'caiomdev' },
    { id: 'u-6', name: 'Bia Rocha', discord_username: 'biarocha' },
    { id: 'u-7', name: 'Lucas Nogueira', discord_username: 'lucasnog' },
  ].map((u, i) => ({
    ...u,
    bio: i === 0 ? 'Front-end no AceleraDev. Lendo um clássico por mês.' : '',
    photo_url: avatar(i),
    instagram: '',
    linkedin: i === 1 ? 'marina-costa' : '',
    github: i === 1 ? 'marinacodes' : '',
    currently_reading_book_id: null,
    // Rafa organizes the club in the demo, so the admin area can be tried out.
    role: (i === 0 ? 'admin' : 'member') as 'admin' | 'member',
    created_at: ago(40 * DAY),
  }));

  const book = (id: string, title: string, author: string, synopsis = '', pdf_url = ''): Book => ({
    id,
    title,
    author,
    cover_url: '',
    synopsis,
    pdf_url,
    source: pdf_url ? 'Domínio público' : '',
    created_at: ago(30 * DAY),
  });

  const books: Book[] = [
    book(
      'b-1',
      'Dom Casmurro',
      'Machado de Assis',
      'Bentinho revisita a própria vida para provar o que talvez nunca tenha acontecido. Capitu traiu ou não traiu?',
      'https://www.gutenberg.org/ebooks/55752',
    ),
    book(
      'b-2',
      'Memórias Póstumas de Brás Cubas',
      'Machado de Assis',
      'Um defunto autor narra a própria vida com ironia, sem pressa e sem medo de ninguém.',
      'https://www.gutenberg.org/ebooks/54829',
    ),
    book('b-3', 'A Metamorfose', 'Franz Kafka', 'Gregor Samsa acorda transformado num inseto — e a família precisa lidar com isso.', 'https://www.gutenberg.org/ebooks/5200'),
    book('b-4', 'Frankenstein', 'Mary Shelley', 'Um cientista cria vida e foge da responsabilidade pelo que criou.', 'https://www.gutenberg.org/ebooks/84'),
    book('b-5', 'O Cortiço', 'Aluísio Azevedo', 'Um cortiço no Rio do século XIX como organismo vivo, ambição e sobrevivência.'),
    book('b-6', 'Orgulho e Preconceito', 'Jane Austen', 'Elizabeth Bennet e Mr. Darcy, primeiras impressões e segundas chances.', 'https://www.gutenberg.org/ebooks/1342'),
    book('b-7', 'O Programador Pragmático', 'Andrew Hunt e David Thomas'),
  ];

  const post = (
    user_id: string,
    book_id: string,
    type: PostType,
    text: string,
    age: number,
    extra: Partial<Post> = {},
  ): Post => ({
    id: uuid(),
    user_id,
    book_id,
    type,
    text,
    rating: null,
    page: null,
    chapter: '',
    created_at: ago(age),
    user_name: '',
    book_title: '',
    book_author: '',
    like_count: 0,
    comment_count: 0,
    liked_by_me: false,
    ...extra,
  });

  const H = 3600000;
  const posts: Post[] = [
    post('u-2', 'b-1', 'reading', 'Capítulo dos olhos de ressaca. Agora entendi por que todo mundo fala disso.', 0.3 * H, { chapter: 'XXXII' }),
    post('u-3', 'b-3', 'review', 'Curto, estranho e muito atual. A parte mais triste não é o inseto, é a família.', 2 * H, { rating: 5 }),
    post('u-4', 'b-7', 'reading', 'O capítulo de "quebrar janelas" é praticamente sobre code review.', 5 * H, { page: 112 }),
    post('u-5', 'b-2', 'review', 'Começa pelo fim e ainda assim prende. O narrador é insuportável do melhor jeito.', 9 * H, { rating: 4 }),
    post(ME_ID, 'b-1', 'reading', 'Bentinho é o narrador menos confiável que já li.', 20 * H, { page: 87 }),
    post('u-6', 'b-6', 'review', 'Achei que seria um romance água com açúcar. Que engano: é afiado.', 30 * H, { rating: 5 }),
    post('u-7', 'b-4', 'reading', 'A criatura lendo Paraíso Perdido é a melhor parte até aqui.', 44 * H, { chapter: '15' }),
    post(ME_ID, 'b-3', 'review', 'Li numa tarde. Kafka escreve o absurdo como se fosse rotina.', 3 * DAY, { rating: 4 }),
    post('u-2', 'b-5', 'review', 'Pesado e necessário. O cortiço é o personagem principal.', 4 * DAY, { rating: 4 }),
  ];

  const week = isoWeek();
  const suggestion = (book_id: string, by: string, reason: string, age: number): Suggestion => ({
    id: uuid(),
    book_id,
    book: null,
    suggested_by: by,
    week,
    reason,
    vote_count: 0,
    created_at: ago(age),
  });

  const suggestions: Suggestion[] = [
    suggestion('b-1', 'u-2', 'Clássico, curto e dá debate garantido sobre narrador não confiável.', 2 * DAY),
    suggestion('b-4', 'u-7', 'Ética de quem cria coisas. Conversa direto com tecnologia.', 1.5 * DAY),
    suggestion('b-3', 'u-3', 'Dá para ler numa semana tranquila, mesmo com trabalho.', DAY),
    suggestion('b-6', 'u-6', 'Para quem acha que não gosta de romance.', 10 * H),
  ];

  // One suggestion from last week (not listed for this week): lets the
  // "no votes on past-week suggestions" rule be exercised, not vacuous.
  suggestions.push({ ...suggestion('b-2', 'u-4', 'Ficou para a semana passada.', 8 * DAY), week: isoWeek(new Date(Date.now() - 7 * DAY)) });

  // votes: user -> suggestion (current week). The current user has not voted yet.
  const votes: { id: string; user_id: string; suggestion_id: string; week: string; created_at: string }[] = [];
  const seedVote = (user_id: string, s: Suggestion) =>
    votes.push({ id: uuid(), user_id, suggestion_id: s.id, week, created_at: ago(H) });
  ['u-2', 'u-3', 'u-4'].forEach((u) => seedVote(u, suggestions[0]));
  ['u-5', 'u-7'].forEach((u) => seedVote(u, suggestions[1]));
  seedVote('u-6', suggestions[3]);

  // comments and likes on posts (#55): flat replies, one like per user.
  const comments: PostComment[] = [];
  const likes: { post_id: string; user_id: string; created_at: string }[] = [];
  const seedComment = (post_id: string, author_id: string, body: string, age: number) =>
    comments.push({ id: uuid(), post_id, author_id, author_name: '', body, created_at: ago(age) });
  seedComment(posts[0]!.id, 'u-3', 'Os olhos de ressaca são a melhor imagem do livro.', 0.2 * H);
  seedComment(posts[1]!.id, 'u-4', 'Também achei a família a parte mais triste.', 1 * H);
  likes.push({ post_id: posts[1]!.id, user_id: ME_ID, created_at: ago(H) });
  likes.push({ post_id: posts[1]!.id, user_id: 'u-4', created_at: ago(H) });
  likes.push({ post_id: posts[0]!.id, user_id: 'u-5', created_at: ago(H) });

  // reading activity: active days per user (UTC calendar days)
  const dayKey = (d: Date) => localDay(d);
  const activities = new Map<string, Set<string>>();
  const record = (userId: string, d = now()) => {
    if (!activities.has(userId)) activities.set(userId, new Set());
    activities.get(userId)!.add(dayKey(d));
  };
  // current user: active the last 6 days (not today yet), plus an older 9-day run
  for (let i = 1; i <= 6; i++) record(ME_ID, new Date(Date.now() - i * DAY));
  for (let i = 12; i <= 20; i++) record(ME_ID, new Date(Date.now() - i * DAY));
  users.slice(1).forEach((u, n) => {
    for (let i = 0; i <= 3 + n * 2; i++) record(u.id, new Date(Date.now() - i * DAY));
  });

  // ---------- domain mirrors ----------

  function streakOf(userId: string) {
    const days = [...(activities.get(userId) ?? [])].sort();
    const set = new Set(days);
    // walk back calendar days (as "YYYY-MM-DD" strings, timezone-free)
    const back = (key: string) => new Date(Date.parse(key + 'T12:00:00Z') - DAY).toISOString().slice(0, 10);
    let cursor = dayKey(now());
    if (!set.has(cursor)) cursor = back(cursor);
    let current = 0;
    while (set.has(cursor)) {
      current++;
      cursor = back(cursor);
    }
    let longest = days.length ? 1 : 0;
    let run = 1;
    for (let i = 1; i < days.length; i++) {
      const consecutive = Date.parse(days[i]!) - Date.parse(days[i - 1]!) === DAY;
      run = consecutive ? run + 1 : 1;
      longest = Math.max(longest, run);
    }
    return { current, longest };
  }

  function withDenorm(p: Post): Post {
    const u = users.find((x) => x.id === p.user_id)!;
    const b = books.find((x) => x.id === p.book_id)!;
    return {
      ...p,
      user_name: u.name,
      book_title: b.title,
      book_author: b.author,
      like_count: likes.filter((l) => l.post_id === p.id).length,
      comment_count: comments.filter((c) => c.post_id === p.id).length,
      liked_by_me: likes.some((l) => l.post_id === p.id && l.user_id === ME_ID),
    };
  }

  function withAuthor(c: PostComment): PostComment {
    return { ...c, author_name: users.find((x) => x.id === c.author_id)?.name ?? '' };
  }

  function withVotes(s: Suggestion): Suggestion {
    return {
      ...s,
      book: books.find((b) => b.id === s.book_id) ?? null,
      vote_count: votes.filter((v) => v.suggestion_id === s.id).length,
    };
  }

  function listSuggestions(w: string) {
    return suggestions
      .filter((s) => s.week === w)
      .map(withVotes)
      .sort((a, b) => b.vote_count - a.vote_count || a.created_at.localeCompare(b.created_at));
  }

  function profile(userId: string) {
    const user = users.find((u) => u.id === userId);
    if (!user) return null;
    const s = streakOf(userId);
    const reviews = posts
      .filter((p) => p.user_id === userId && p.type === 'review')
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 10)
      .map(withDenorm);
    const booksRead = new Set(posts.filter((p) => p.user_id === userId && p.type === 'review').map((p) => p.book_id)).size;
    return { user, current_streak: s.current, longest_streak: s.longest, books_read: booksRead, reviews };
  }

  function findOrCreateBook(title: string, author: string): Book {
    const found = books.find((b) => b.title === title && b.author === author);
    if (found) return found;
    const b = book(uuid(), title, author);
    b.created_at = now().toISOString();
    books.push(b);
    return b;
  }

  // ---------- router ----------

  const ok = (data: unknown, status = 200): Res => ({ status, data });
  const fail = (status: number, error: string): Res => ({ status, data: { error } });
  const VALIDATION = () => fail(400, 'validation failed');
  const blank = (s: unknown) => typeof s !== 'string' || s.trim() === '';

  async function handle(method: string, path: string, body: unknown, token: string | null): Promise<Res> {
    if (latency) await new Promise((r) => setTimeout(r, 180 + Math.random() * 220));
    const url = new URL(path, 'http://mock');
    const route = `${method} ${url.pathname}`;
    const q = url.searchParams;
    const b = (body ?? {}) as Record<string, unknown>;

    // public routes
    if (route === 'GET /auth/discord/callback') {
      if (blank(q.get('code'))) return VALIDATION();
      // Unlike the real API, the mock returns the token: the client uses
      // it as the mock-mode stand-in for the session cookie (client.ts).
      return ok({ user: users[0], token: MOCK_TOKEN });
    }
    if (route === 'POST /auth/logout') return ok({});
    if (route === 'GET /book-of-the-week') {
      const list = listSuggestions(week);
      const top = list[0] && list[0].vote_count > 0 ? list[0] : null;
      return ok({ week, votes: top?.vote_count ?? 0, suggestion: top });
    }

    // everything else requires the Bearer token
    if (token !== MOCK_TOKEN) return fail(401, 'unauthorized');
    const me = ME_ID;

    if (route === 'GET /auth/session') return ok({ user_id: me });

    if (route === 'GET /me') return ok(profile(me));
    if (route === 'PATCH /me') {
      const u = users.find((x) => x.id === me)!;
      if (typeof b.bio === 'string') u.bio = b.bio;
      if (typeof b.photo_url === 'string') u.photo_url = b.photo_url;
      for (const { key } of SOCIAL_NETWORKS) {
        const handle = b[key];
        if (typeof handle !== 'string') continue;
        if (!isValidHandle(key, handle)) return { status: 400, data: { error: 'validation failed' } };
        u[key] = handle;
      }
      if (typeof b.currently_reading_book_id === 'string') {
        if (!books.some((x) => x.id === b.currently_reading_book_id)) return fail(500, 'internal error');
        u.currently_reading_book_id = b.currently_reading_book_id;
      }
      return ok(u);
    }
    if (method === 'GET' && url.pathname.startsWith('/users/')) {
      const p = profile(url.pathname.slice('/users/'.length));
      return p ? ok(p) : fail(404, 'user not found');
    }
    if (route === 'GET /feed') {
      const type = q.get('type') ?? '';
      if (!['', 'all', 'review', 'reading'].includes(type)) return VALIDATION();
      let limit = Number(q.get('limit') ?? 20);
      if (!(limit > 0 && limit <= 100)) limit = 20;
      const offset = Math.max(0, Number(q.get('offset') ?? 0) || 0);
      const list = posts
        .filter((p) => type === '' || type === 'all' || p.type === type)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(offset, offset + limit)
        .map(withDenorm);
      return ok({ posts: list });
    }
    if (route === 'POST /posts') {
      let bk: Book | undefined;
      if (!blank(b.book_id)) {
        bk = books.find((x) => x.id === b.book_id);
        if (!bk) return fail(404, 'book not found');
      } else {
        if (blank(b.title) || blank(b.author)) return VALIDATION();
        bk = findOrCreateBook(String(b.title).trim(), String(b.author).trim());
      }
      const type = b.type as PostType;
      const text = typeof b.text === 'string' ? b.text.trim() : '';
      const rating = typeof b.rating === 'number' ? b.rating : null;
      const page = typeof b.page === 'number' ? b.page : null;
      const chapter = typeof b.chapter === 'string' ? b.chapter.trim() : '';
      if (!text) return VALIDATION();
      if (type === 'review' && (rating === null || rating < 1 || rating > 5)) return VALIDATION();
      if (type === 'reading' && page === null && !chapter) return VALIDATION();
      if (type !== 'review' && type !== 'reading') return VALIDATION();
      const p = post(me, bk.id, type, text, 0, { rating, page, chapter, created_at: now().toISOString() });
      posts.push(p);
      record(me);
      return ok(p, 201); // like the API: no user_name/book_title on create
    }
    // One post, with counts (GET /posts/{id}).
    const postMatch = url.pathname.match(/^\/posts\/([^/]+)$/);
    if (method === 'GET' && postMatch) {
      const p = posts.find((x) => x.id === postMatch[1]);
      return p ? ok(withDenorm(p)) : fail(404, 'post not found');
    }
    // Comments on a post: list, create, delete (#55).
    const commentMatch = url.pathname.match(/^\/posts\/([^/]+)\/comments(?:\/([^/]+))?$/);
    if (commentMatch) {
      const postId = commentMatch[1]!;
      const commentId = commentMatch[2];
      const p = posts.find((x) => x.id === postId);
      if (!p) return fail(404, 'post not found');
      if (method === 'GET' && !commentId) {
        return ok({
          comments: comments
            .filter((c) => c.post_id === postId)
            .sort((a, b) => a.created_at.localeCompare(b.created_at))
            .map(withAuthor),
        });
      }
      if (method === 'POST' && !commentId) {
        const body = typeof b.body === 'string' ? b.body.trim() : '';
        if (!body || body.length > 1000) return VALIDATION();
        const c: PostComment = { id: uuid(), post_id: postId, author_id: me, author_name: '', body, created_at: now().toISOString() };
        comments.push(c);
        return ok(withAuthor(c), 201);
      }
      if (method === 'DELETE' && commentId) {
        const c = comments.find((x) => x.id === commentId && x.post_id === postId);
        if (!c) return fail(404, 'comment not found');
        if (c.author_id !== me && users.find((x) => x.id === me)?.role !== 'admin') return fail(403, 'forbidden');
        comments.splice(comments.indexOf(c), 1);
        return ok(null, 204);
      }
    }
    // Likes on a post: like / unlike, both idempotent (#55).
    const likeMatch = url.pathname.match(/^\/posts\/([^/]+)\/like$/);
    if (likeMatch) {
      const postId = likeMatch[1]!;
      if (!posts.some((x) => x.id === postId)) return fail(404, 'post not found');
      if (method === 'POST') {
        if (!likes.some((l) => l.post_id === postId && l.user_id === me)) {
          likes.push({ post_id: postId, user_id: me, created_at: now().toISOString() });
        }
        return ok({ liked: true });
      }
      if (method === 'DELETE') {
        const i = likes.findIndex((l) => l.post_id === postId && l.user_id === me);
        if (i >= 0) likes.splice(i, 1);
        return ok({ liked: false });
      }
    }
    if (route === 'POST /suggestions') {
      if (blank(b.title) || blank(b.author) || blank(b.reason)) return VALIDATION();
      const bk = findOrCreateBook(String(b.title).trim(), String(b.author).trim());
      if (suggestions.some((s) => s.book_id === bk.id && s.week === week)) return VALIDATION();
      const s = suggestion(bk.id, me, String(b.reason).trim(), 0);
      s.created_at = now().toISOString();
      suggestions.push(s);
      return ok({ ...s, book: bk }, 201);
    }
    if (route === 'GET /suggestions') return ok({ suggestions: listSuggestions(q.get('week') || week) });
    if (route === 'POST /votes') {
      const s = suggestions.find((x) => x.id === b.suggestion_id);
      if (!s) return fail(404, 'suggestion not found');
      if (s.week !== week) return fail(400, 'suggestion is not from the current week');
      if (votes.some((v) => v.user_id === me && v.week === week)) return fail(409, 'already voted this week');
      const v = { id: uuid(), user_id: me, suggestion_id: s.id, week, created_at: now().toISOString() };
      votes.push(v);
      record(me);
      return ok(v, 201);
    }
    if (route === 'GET /streak/me') return ok(streakOf(me));

    return fail(404, 'not found');
  }

  return { fetch: handle };
}

// The dev mock resets on reload, so forget votes the front remembered from a previous run.
if (typeof sessionStorage !== 'undefined') {
  Object.keys(sessionStorage)
    .filter((k) => k.startsWith('pages.voted.'))
    .forEach((k) => sessionStorage.removeItem(k));
}

let shared: ReturnType<typeof createMockApi> | undefined;

/** Entry point used by the HTTP client when VITE_USE_MOCKS=true. */
export function mockFetch(method: string, path: string, body: unknown, token: string | null): Promise<Res> {
  shared ??= createMockApi();
  return shared.fetch(method, path, body, token);
}
