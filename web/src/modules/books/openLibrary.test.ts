import { describe, expect, it } from 'vitest';
import { __test, authorAttempts, coverKey, coverSearches, looseQuery } from './openLibrary';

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

describe('busca livre (última tentativa)', () => {
  it('tira símbolos do título e usa o primeiro autor', () => {
    expect(looseQuery('A Sutil Arte de Ligar o F*da-Se', 'Mark Manson')).toBe('Sutil Arte de Ligar da Se Mark Manson');
    expect(looseQuery('A coragem de não agradar', 'Ichiro Kishim e Fumitake Koga')).toBe('coragem de não agradar Ichiro Kishim');
  });

  it('vem depois das buscas por título e autor', () => {
    const tries = coverSearches('A Sutil Arte de Ligar o F*da-Se', 'Mark Manson').map(String);
    expect(tries).toHaveLength(3);
    expect(tries[0]).toContain('author=Mark+Manson');
    expect(tries[2]).toMatch(/^q=Sutil/);
  });
});

describe('cache de capas', () => {
  const { fromCache, MISS_TTL } = __test;
  const now = 1_000_000_000_000;
  it('capa achada fica guardada', () => expect(fromCache(123, now)).toBe(123));
  it('"sem capa" recente não busca de novo', () => expect(fromCache(-(now - 1000), now)).toBe(0));
  it('"sem capa" antigo é tentado de novo', () => expect(fromCache(-(now - MISS_TTL - 1), now)).toBeUndefined());
  it('o 0 da versão antiga não vale como resposta', () => expect(fromCache(0, now)).toBeUndefined());
});
