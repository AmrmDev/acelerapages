import { API_BASE, USE_MOCKS, http } from '@/shared/api/client';
import type { LoginResponse } from './model/types';

/**
 * Starts the Discord login: a full-page navigation to the API, which
 * redirects (302) to Discord with a signed state. Discord then sends the
 * browser to the front's /auth/callback (DISCORD_REDIRECT_URI).
 */
export function startDiscordLogin() {
  if (USE_MOCKS) {
    window.location.assign('/auth/callback?code=mock&state=mock');
    return;
  }
  window.location.assign(`${API_BASE}/auth/discord/login`);
}

/** Completes the login with the code/state Discord handed to the front. */
export function completeDiscordLogin(code: string, state: string) {
  const q = new URLSearchParams({ code, state });
  return http.get<LoginResponse>(`/auth/discord/callback?${q}`);
}
