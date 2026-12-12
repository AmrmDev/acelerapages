import { describe, expect, it } from 'vitest';
import { commentSchema, postFormSchema } from './rules';

// Mirrors domain/post.go Post.Validate.
const base = { title: 'Dom Casmurro', author: 'Machado de Assis', text: 'Bom demais' };
const issues = (v: object) => {
  const r = postFormSchema.safeParse(v);
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
};

describe('post rules', () => {
  it('accepts a review with text and rating 1..5', () => {
    for (const rating of [1, 5]) expect(issues({ ...base, type: 'review', rating })).toEqual([]);
  });
  it('rejects a review without rating, or out of 1..5', () => {
    expect(issues({ ...base, type: 'review' })).toContain('rating');
    expect(issues({ ...base, type: 'review', rating: 0 })).toContain('rating');
    expect(issues({ ...base, type: 'review', rating: 6 })).toContain('rating');
  });
  it('accepts a reading update with page OR chapter', () => {
    expect(issues({ ...base, type: 'reading', page: 87 })).toEqual([]);
    expect(issues({ ...base, type: 'reading', chapter: 'XXXII' })).toEqual([]);
  });
  it('rejects a reading update with neither page nor chapter (blank chapter counts as none)', () => {
    expect(issues({ ...base, type: 'reading' })).toContain('page');
    expect(issues({ ...base, type: 'reading', chapter: '   ' })).toContain('page');
  });
  it('always needs book title, author and text (whitespace is blank)', () => {
    const got = issues({ type: 'review', rating: 3, title: ' ', author: '', text: '  ' });
    expect(got).toEqual(expect.arrayContaining(['title', 'author', 'text']));
  });
});

// Mirrors domain/comment.go PostComment.Validate.
describe('comment rules', () => {
  it('accepts a non-blank body up to 1000 characters', () => {
    expect(commentSchema.safeParse({ body: 'Concordo demais.' }).success).toBe(true);
    expect(commentSchema.safeParse({ body: 'x'.repeat(1000) }).success).toBe(true);
  });
  it('rejects a blank body', () => {
    const r = commentSchema.safeParse({ body: '   ' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Escreva alguma coisa.');
  });
  it('rejects a body over 1000 characters', () => {
    const r = commentSchema.safeParse({ body: 'x'.repeat(1001) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Máximo de 1000 caracteres.');
  });
});
