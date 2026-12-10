import { describe, expect, it } from 'vitest';
import { authorAttempts, coverKey } from './openLibrary';

describe('authorAttempts', () => {
  it('tenta o texto todo, depois o primeiro autor, depois só o título', () => {
    expect(authorAttempts('Ichiro Kishim e Fumitake Koga')).toEqual(['Ichiro Kishim e Fumitake Koga', 'Ichiro Kishim', '']);
    expect(authorAttempts('Andrew Hunt, David Thomas')).toEqual(['Andrew Hunt, David Thomas', 'Andrew Hunt', '']);
  });

  it('um autor só: o nome e depois sem autor', () => {
    expect(authorAttempts('Machado de Assis')).toEqual(['Machado de Assis', '']);
  });

  it('sem autor: busca só pelo título', () => {
    expect(authorAttempts('  ')).toEqual(['']);
  });
});

describe('coverKey', () => {
  it('ignora acento, caixa e espaços nas pontas', () => {
    expect(coverKey(' A Coragem de NÃO agradar ', 'Fumitake Koga')).toBe(coverKey('a coragem de nao agradar', 'fumitake koga'));
  });
});
