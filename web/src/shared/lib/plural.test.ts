import { describe, expect, it } from 'vitest';
import { plural } from './plural';

describe('plural', () => {
  it('singular só para 1', () => {
    expect(plural(1, 'voto', 'votos')).toBe('voto');
    expect(plural(0, 'voto', 'votos')).toBe('votos');
    expect(plural(2, 'sugestão', 'sugestões')).toBe('sugestões');
  });
});
