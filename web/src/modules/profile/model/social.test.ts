import { describe, expect, it } from 'vitest';
import { isValidHandle, toHandle } from './social';

describe('toHandle', () => {
  it('accepts the handle, with or without @', () => {
    expect(toHandle('instagram', ' @ana.lima ')).toBe('ana.lima');
    expect(toHandle('github', 'analima')).toBe('analima');
  });
  it('extracts the handle from a pasted link', () => {
    expect(toHandle('instagram', 'https://www.instagram.com/ana.lima/?hl=pt')).toBe('ana.lima');
    expect(toHandle('linkedin', 'br.linkedin.com/in/ana-lima/')).toBe('ana-lima');
    expect(toHandle('github', 'https://github.com/analima/repo')).toBe('analima');
  });
});

describe('isValidHandle', () => {
  it('accepts empty (not filled) and well formed handles', () => {
    expect(isValidHandle('github', '')).toBe(true);
    expect(isValidHandle('linkedin', 'ana-júlia-123')).toBe(true);
  });
  it('rejects links to other places and unsafe text', () => {
    expect(isValidHandle('instagram', toHandle('instagram', 'https://evil.com/ana'))).toBe(false);
    expect(isValidHandle('github', 'javascript:alert(1)')).toBe(false);
    expect(isValidHandle('instagram', 'a'.repeat(31))).toBe(false);
  });
});
