import { describe, expect, it } from 'vitest';
import type { Post } from '@/modules/feed';
import type { Book, BookOfTheWeek, Suggestion } from '@/modules/books';
import { memberActivity, weekChecklist, weekStats } from './rules';

const now = new Date('2026-12-09T15:00:00Z'); // Wednesday, ISO week 50
const post = (id: string, user: string, at: string): Post => ({
  id,
  user_id: user,
  user_name: user.toUpperCase(),
  book_id: 'b',
  book_title: 'T',
  book_author: 'A',
  type: 'reading',
  text: '',
  rating: null,
  page: 1,
  chapter: '',
  created_at: at,
  like_count: 0,
  comment_count: 0,
  liked_by_me: false,
});
const sug = (votes: number, book: Partial<Book> = {}): Suggestion => ({
  id: `s${votes}`,
  book_id: 'b',
  book: { id: 'b', title: 'T', author: 'A', cover_url: '', synopsis: '', pdf_url: '', source: '', created_at: '', ...book },
  suggested_by: 'u',
  week: '2026-W50',
  reason: '',
  vote_count: votes,
  created_at: now.toISOString(),
});

describe('weekStats', () => {
  it('soma votos e conta só posts e pessoas desta semana', () => {
    const posts = [post('1', 'a', '2026-12-08T12:00:00Z'), post('2', 'a', '2026-12-09T12:00:00Z'), post('3', 'b', '2026-12-09T13:00:00Z'), post('4', 'c', '2026-12-01T12:00:00Z')];
    expect(weekStats([sug(3), sug(2)], posts, now)).toEqual({ suggestions: 2, votes: 5, postsThisWeek: 3, activeMembers: 2 });
  });

  it('segunda 00:30 em São Paulo já é a semana nova (domingo 23:30 não é)', () => {
    const monday = new Date('2026-12-14T03:30:00Z'); // Mon 00:30 in São Paulo
    const sundayLate = post('1', 'a', '2026-12-14T02:30:00Z'); // Sun 23:30 in São Paulo
    expect(weekStats([], [sundayLate], monday).postsThisWeek).toBe(0);
  });
});

describe('memberActivity', () => {
  it('agrupa por pessoa e ordena pelo post mais recente', () => {
    const out = memberActivity([post('1', 'a', '2026-12-01T00:00:00Z'), post('2', 'b', '2026-12-05T00:00:00Z'), post('3', 'a', '2026-12-08T00:00:00Z')]);
    expect(out.map((m) => [m.user_id, m.posts])).toEqual([
      ['a', 2],
      ['b', 1],
    ]);
  });
});

describe('weekChecklist', () => {
  it('sem votos o livro da semana não existe: votos, PDF e capa ficam pendentes', () => {
    const botw: BookOfTheWeek = { week: '2026-W50', votes: 0, suggestion: null };
    expect(weekChecklist([sug(0)], botw).map((c) => c.done)).toEqual([true, false, false, false]);
  });

  it('com PDF e capa, tudo em dia', () => {
    const s = sug(3, { pdf_url: 'https://gutenberg.org/x.pdf', cover_url: 'https://x/c.jpg' });
    expect(weekChecklist([s], { week: '2026-W50', votes: 3, suggestion: s }).every((c) => c.done)).toBe(true);
  });
});
