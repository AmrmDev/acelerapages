import { describe, expect, it } from 'vitest';
import { suggestSchema } from './rules';

// Mirrors BookService.SuggestBook: title, author and reason are required.
describe('suggestion rules', () => {
  it('accepts title + author + reason', () => {
    expect(suggestSchema.safeParse({ title: 'O Alienista', author: 'Machado de Assis', reason: 'Curto' }).success).toBe(true);
  });
  it.each(['title', 'author', 'reason'])('rejects a blank %s', (field) => {
    const v = { title: 'O Alienista', author: 'Machado de Assis', reason: 'Curto', [field]: '   ' };
    const r = suggestSchema.safeParse(v);
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.path[0])).toEqual([field]);
  });
});
