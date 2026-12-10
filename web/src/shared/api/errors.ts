/**
 * Mirrors transport/http/helpers.go writeError: the API answers
 * {"error": "<message>"} with these statuses. The UI shows the Portuguese
 * message for each case.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly apiMessage: string;

  constructor(status: number, apiMessage: string) {
    super(apiMessage);
    this.name = 'ApiError';
    this.status = status;
    this.apiMessage = apiMessage;
  }

  get isValidation() {
    return this.status === 400;
  }
  get isUnauthorized() {
    return this.status === 401;
  }
  get isNotGuildMember() {
    return this.status === 403;
  }
  get isNotFound() {
    return this.status === 404;
  }
  get isAlreadyVoted() {
    return this.status === 409;
  }
  /** The API's abuse protection: too many requests in a short time. */
  get isRateLimited() {
    return this.status === 429;
  }
}

const messages: Record<number, string> = {
  400: 'Confira os campos e tente de novo.',
  401: 'Sua sessão expirou. Entre de novo.',
  403: 'O Pages é só para quem está no servidor do AceleraDev no Discord.',
  404: 'Não encontramos o que você procurou.',
  409: 'Você já votou esta semana.',
  413: 'Esse texto ficou grande demais. Encurte e tente de novo.',
  429: 'Muitas ações em pouco tempo. Espere alguns segundos e tente de novo.',
  502: 'Não deu para falar com o Discord. Tente de novo.',
};

/** Human message for any error thrown by the API layer. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError && err.apiMessage === 'suggestion is not from the current week')
    return 'Essa sugestão é de uma semana passada. Vote numa sugestão desta semana.';
  if (err instanceof ApiError) return messages[err.status] ?? 'Algo deu errado do nosso lado.';
  return 'Sem conexão com o servidor.';
}
