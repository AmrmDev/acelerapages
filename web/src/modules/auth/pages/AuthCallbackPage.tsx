import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ApiError } from '@/shared/api/errors';
import { Button, Logo, PagesLoader } from '@/shared/ui';
import { completeDiscordLogin, startDiscordLogin, takeReturnPath } from '../api';
import { useAuth } from '../AuthProvider';

/** Why the login did not finish, each with its own words and way out. */
type Failure = 'cancelled' | 'bad-link' | 'expired' | 'not-member' | 'discord-down' | 'offline' | 'unknown';

const copy: Record<Failure, { title: string; body: string; retry: string }> = {
  cancelled: {
    title: 'Login cancelado',
    body: 'Você fechou a autorização no Discord. Nada foi salvo. Quando quiser, é só entrar de novo.',
    retry: 'Entrar com Discord',
  },
  'bad-link': {
    title: 'Link de login inválido',
    body: 'Este endereço não veio do Discord ou já foi usado. Comece o login de novo pelo botão.',
    retry: 'Começar de novo',
  },
  expired: {
    title: 'O login expirou',
    body: 'O pedido de login vale por 10 minutos e este passou do tempo. Comece de novo.',
    retry: 'Começar de novo',
  },
  'not-member': {
    title: 'Ainda não é membro',
    body: 'O Pages é só para quem está no servidor do AceleraDev no Discord. Se você já está no servidor, confira se entrou com a conta certa do Discord.',
    retry: 'Tentar com outra conta',
  },
  'discord-down': {
    title: 'Não deu para falar com o Discord',
    body: 'O Discord não confirmou o login agora. Isso costuma passar rápido. Tente de novo em instantes.',
    retry: 'Tentar de novo',
  },
  offline: {
    title: 'Sem conexão',
    body: 'Não conseguimos falar com o servidor do Pages. Confira sua internet e tente de novo.',
    retry: 'Tentar de novo',
  },
  unknown: {
    title: 'Não deu para entrar',
    body: 'Algo deu errado do nosso lado. Tente de novo em instantes.',
    retry: 'Tentar de novo',
  },
};

/** Maps the API answer (transport/http/helpers.go writeError) to a case. */
function failureOf(err: unknown): Failure {
  if (!(err instanceof ApiError)) return 'offline';
  switch (err.status) {
    case 400:
      return 'bad-link';
    case 401: // the signed state failed or is older than 10 minutes
      return 'expired';
    case 403:
      return 'not-member';
    case 502: // code exchange or Discord profile call failed
      return 'discord-down';
    default:
      return 'unknown';
  }
}

/**
 * Discord sends the browser here (DISCORD_REDIRECT_URI) with ?code&state.
 * The front hands both to the API's existing callback, which checks the
 * guild membership and sets the session cookie. The answer carries only
 * the user — the token never reaches JavaScript (issue #30).
 */
export function AuthCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [failure, setFailure] = useState<Failure | null>(null);
  const started = useRef(false); // StrictMode runs effects twice; a code is single-use.

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = params.get('code') ?? '';
    const state = params.get('state') ?? '';
    if (params.get('error')) return setFailure('cancelled'); // e.g. access_denied
    if (!code || !state) return setFailure('bad-link');
    completeDiscordLogin(code, state)
      .then(() => {
        signIn();
        navigate(takeReturnPath(), { replace: true });
      })
      .catch((err) => setFailure(failureOf(err)));
  }, [params, navigate, signIn]);

  const text = failure ? copy[failure] : null;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo className="text-2xl" />
      {!text ? (
        <PagesLoader size={72} label="Conferindo seu acesso no Discord…" />
      ) : (
        <div role="alert" className="flex flex-col items-center gap-6">
          <h1 className="text-3xl font-bold tracking-tight">{text.title}</h1>
          <p className="max-w-sm text-muted">{text.body}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={() => startDiscordLogin(sessionStorage.getItem('pages.returnTo'))}>{text.retry}</Button>
            <Link to="/livro-da-semana">
              <Button variant="soft">Ver livro da semana</Button>
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
