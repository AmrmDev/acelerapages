/**
 * Open Library (Internet Archive): free book search and covers, no key.
 * Used only for display — the book data the club stores still comes from
 * the API. Covers are fetched by cover id, which Open Library serves
 * without the per-IP limit it applies to ISBN lookups.
 * https://openlibrary.org/dev/docs/api/search · https://openlibrary.org/dev/docs/api/covers
 */

const SEARCH = 'https://openlibrary.org/search.json';
// v2: misses now expire. v1 kept "no cover" forever, so a book whose search
// was later fixed never got its cover; it is dropped on first use.
const CACHE_KEY = 'pages.covers.v2';
const OLD_CACHE_KEYS = ['pages.covers.v1'];
/** A miss is tried again after this long: catalogs and our search improve. */
const MISS_TTL = 7 * 24 * 60 * 60 * 1000;

export type CoverSize = 'S' | 'M' | 'L';

/** default=false makes a missing cover a 404 (onError) instead of a blank pixel. */
export const coverImageUrl = (id: number, size: CoverSize = 'M') => `https://covers.openlibrary.org/b/id/${id}-${size}.jpg?default=false`;

export interface OpenLibraryBook {
  key: string;
  title: string;
  author: string;
  year?: number;
  coverId?: number;
}

interface SearchDoc {
  key: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  first_publish_year?: number;
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();

export const coverKey = (title: string, author: string) => `${norm(title)}|${norm(author)}`;

/** Books that match what the person is typing, for the suggestion form. */
export async function searchBooks(query: string, signal?: AbortSignal): Promise<OpenLibraryBook[]> {
  const q = new URLSearchParams({ q: query.trim(), fields: 'key,title,author_name,cover_i,first_publish_year', limit: '6' });
  const res = await fetch(`${SEARCH}?${q}`, { signal });
  if (!res.ok) throw new Error(`open library ${res.status}`);
  const { docs = [] } = (await res.json()) as { docs?: SearchDoc[] };
  return docs
    .filter((d) => d.title)
    .map((d) => ({
      key: d.key,
      title: d.title!,
      author: d.author_name?.slice(0, 2).join(' e ') ?? '',
      year: d.first_publish_year,
      coverId: d.cover_i,
    }));
}

// Remembered answers: a cover id (> 0), or a miss stored as -(when it was
// checked), so it can be tried again after MISS_TTL.
function readCache(): Record<string, number> {
  try {
    for (const k of OLD_CACHE_KEYS) localStorage.removeItem(k);
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

/** Cached answer: the id, 0 for a recent miss, undefined when unknown or the miss is old. */
function fromCache(value: number | undefined, now = Date.now()): number | undefined {
  if (value === undefined) return undefined;
  if (value > 0) return value;
  return value !== 0 && now + value < MISS_TTL ? 0 : undefined;
}

export function cachedCoverId(title: string, author: string): number | undefined {
  return fromCache(readCache()[coverKey(title, author)]);
}

function remember(key: string, id: number) {
  const cache = readCache();
  cache[key] = id > 0 ? id : -Date.now();
  const keys = Object.keys(cache);
  // Keep it small: drop the oldest entries past 300 books.
  for (const k of keys.slice(0, Math.max(0, keys.length - 300))) delete cache[k];
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    /* storage full or blocked: the in-memory query cache still works */
  }
}

/**
 * Author variants to try, most precise first. People type authors loosely
 * ("Ichiro Kishim e Fumitake Koga"), and Open Library's author filter is
 * strict, so: the whole text, then the first author, then no author at all.
 */
const firstAuthor = (author: string) => author.trim().split(/\s*(?:,|;|&|\be\b|\band\b)\s*/i)[0]?.trim() ?? '';

export function authorAttempts(author: string): string[] {
  const full = author.trim();
  const first = firstAuthor(full);
  return [...new Set([full, first, ''])].filter((a, i, all) => a !== '' || i === all.length - 1);
}

/**
 * Free-text query for the last attempt: title words and the first author,
 * without symbols. It finds books the title filter misses, such as a
 * censored title ("A Sutil Arte de Ligar o F*da-Se") or a translation
 * Open Library files under the original title.
 */
export function looseQuery(title: string, author: string): string {
  const words = (s: string) => s.replace(/[^\p{L}\p{N}\s]+/gu, ' ').split(/\s+/).filter((w) => w.length > 1);
  return [...words(title), ...words(firstAuthor(author))].join(' ');
}

/** Search requests for a cover, most precise first. */
export function coverSearches(title: string, author: string): URLSearchParams[] {
  const tries = authorAttempts(author).map((a) => {
    const q = new URLSearchParams({ title: title.trim(), fields: 'cover_i', limit: '5' });
    if (a) q.set('author', a);
    return q;
  });
  const loose = looseQuery(title, author);
  if (loose) tries.push(new URLSearchParams({ q: loose, fields: 'cover_i', limit: '5' }));
  return tries;
}

/** Cover id for a title + author, or 0 when there is none. Network errors throw (not cached). */
export async function findCoverId(title: string, author: string, signal?: AbortSignal): Promise<number> {
  const key = coverKey(title, author);
  const known = fromCache(readCache()[key]);
  if (known !== undefined) return known;
  let id = 0;
  for (const q of coverSearches(title, author)) {
    const res = await fetch(`${SEARCH}?${q}`, { signal });
    if (!res.ok) throw new Error(`open library ${res.status}`);
    const { docs = [] } = (await res.json()) as { docs?: SearchDoc[] };
    id = docs.find((d) => d.cover_i)?.cover_i ?? 0;
    if (id) break;
  }
  remember(key, id);
  return id;
}

export const __test = { fromCache, MISS_TTL };
