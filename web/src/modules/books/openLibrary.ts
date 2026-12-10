/**
 * Open Library (Internet Archive): free book search and covers, no key.
 * Used only for display — the book data the club stores still comes from
 * the API. Covers are fetched by cover id, which Open Library serves
 * without the per-IP limit it applies to ISBN lookups.
 * https://openlibrary.org/dev/docs/api/search · https://openlibrary.org/dev/docs/api/covers
 */

const SEARCH = 'https://openlibrary.org/search.json';
const CACHE_KEY = 'pages.covers.v1';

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

// Remembered answers: cover id, or 0 for "Open Library has no cover".
function readCache(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

export function cachedCoverId(title: string, author: string): number | undefined {
  return readCache()[coverKey(title, author)];
}

function remember(key: string, id: number) {
  const cache = readCache();
  cache[key] = id;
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
export function authorAttempts(author: string): string[] {
  const full = author.trim();
  const first = full.split(/\s*(?:,|;|&|\be\b|\band\b)\s*/i)[0]?.trim() ?? '';
  return [...new Set([full, first, ''])].filter((a, i, all) => a !== '' || i === all.length - 1);
}

/** Cover id for a title + author, or 0 when there is none. Network errors throw (not cached). */
export async function findCoverId(title: string, author: string, signal?: AbortSignal): Promise<number> {
  const key = coverKey(title, author);
  const known = readCache()[key];
  if (known !== undefined) return known;
  let id = 0;
  for (const a of authorAttempts(author)) {
    const q = new URLSearchParams({ title: title.trim(), fields: 'cover_i', limit: '5' });
    if (a) q.set('author', a);
    const res = await fetch(`${SEARCH}?${q}`, { signal });
    if (!res.ok) throw new Error(`open library ${res.status}`);
    const { docs = [] } = (await res.json()) as { docs?: SearchDoc[] };
    id = docs.find((d) => d.cover_i)?.cover_i ?? 0;
    if (id) break;
  }
  remember(key, id);
  return id;
}
