import { describe, expect, it } from 'vitest';
import { ApiError, errorMessage } from './errors';

// transport/http/helpers.go answers {"error": "..."}; the UI shows Portuguese.
describe('errorMessage', () => {
  it.each([
    [400, 'Confira os campos e tente de novo.'],
    [401, 'Sua sessão expirou. Entre de novo.'],
    [403, 'O Pages é só para quem está no servidor do AceleraDev no Discord.'],
    [404, 'Não encontramos o que você procurou.'],
    [409, 'Você já votou esta semana.'],
    [413, 'Esse texto ficou grande demais. Encurte e tente de novo.'],
    [429, 'Muitas ações em pouco tempo. Espere alguns segundos e tente de novo.'],
    [502, 'Não deu para falar com o Discord. Tente de novo.'],
    [500, 'Algo deu errado do nosso lado.'],
  ])('status %i → %s', (status, text) => {
    expect(errorMessage(new ApiError(status, 'x'))).toBe(text);
  });

  it('tells the past-week vote apart from other 400s', () => {
    expect(errorMessage(new ApiError(400, 'suggestion is not from the current week'))).toMatch(/semana passada/);
    expect(errorMessage(new ApiError(400, 'validation failed'))).not.toMatch(/semana passada/);
  });

  it('a non-API error means no connection', () => {
    expect(errorMessage(new TypeError('Failed to fetch'))).toBe('Sem conexão com o servidor.');
  });
});

describe('ApiError flags', () => {
  it('maps status to meaning', () => {
    const e = (s: number) => new ApiError(s, 'x');
    expect(e(400).isValidation).toBe(true);
    expect(e(401).isUnauthorized).toBe(true);
    expect(e(403).isNotGuildMember).toBe(true);
    expect(e(404).isNotFound).toBe(true);
    expect(e(409).isAlreadyVoted).toBe(true);
    expect(e(409).isValidation).toBe(false); // negative control
  });
});
