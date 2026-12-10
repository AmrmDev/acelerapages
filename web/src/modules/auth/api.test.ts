import { describe, expect, it } from 'vitest';
import { safeReturnPath } from './api';

describe('safeReturnPath', () => {
  it('aceita caminhos do próprio site', () => {
    expect(safeReturnPath('/sugerir')).toBe('/sugerir');
    expect(safeReturnPath('/u/123?aba=resenhas')).toBe('/u/123?aba=resenhas');
  });

  it('recusa qualquer coisa que possa levar para outro site', () => {
    for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', 'evil.com', '', null, undefined, 42, { type: 'click' }])
      expect(safeReturnPath(bad)).toBeNull();
  });

  it('não volta para o próprio login', () => {
    expect(safeReturnPath('/login')).toBeNull();
    expect(safeReturnPath('/auth/callback?code=x')).toBeNull();
  });
});
