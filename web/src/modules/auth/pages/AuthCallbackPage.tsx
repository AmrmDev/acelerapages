import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ApiError, errorMessage } from '@/shared/api/errors';
import { Button, Logo, PagesLoader } from '@/shared/ui';
import { completeDiscordLogin, startDiscordLogin } from '../api';
import { useAuth } from '../AuthProvider';

/**
 * Discord sends the browser here (DISCORD_REDIRECT_URI) with ?code&state.
 * The front hands both to the API's existing callback, which checks the
 * guild membership and answers {user, token}.
 */
export function AuthCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [error, setError] = useState<unknown>(null);
  const started = useRef(false); // StrictMode runs effects twice; a code is single-use.

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = params.get('code') ?? '';
    const state = params.get('state') ?? '';
    if (params.get('error') || !code) {
      setError(new ApiError(400, 'login cancelled'));
      return;
    }
    completeDiscordLogin(code, state)
      .then(({ token }) => {
        signIn(token);
        navigate('/', { replace: true });
      })
      .catch(setError);
  }, [params, navigate, signIn]);

  const notMember = error instanceof ApiError && error.isNotGuildMember;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo className="text-2xl" />
      {!error ? (
        <>
          <PagesLoader size={72} label="Conferindo seu acesso no Discord…" />
        </>
      ) : (
        <>
          <h1 className="text-3xl font-bold tracking-tight">{notMember ? 'Ainda não é membro' : 'Não deu para entrar'}</h1>
          <p className="max-w-sm text-muted">
            {error instanceof ApiError && error.isValidation ? 'O login foi cancelado ou expirou.' : errorMessage(error)}
          </p>
          <div className="flex gap-3">
            <Button onClick={startDiscordLogin}>Tentar de novo</Button>
            <Link to="/livro-da-semana">
              <Button variant="soft">Ver livro da semana</Button>
            </Link>
          </div>
        </>
      )}
    </main>
  );
}
