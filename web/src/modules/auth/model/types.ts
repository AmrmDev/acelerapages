/** Mirrors handlers.go publicUser (domain/user.go). */
export interface User {
  id: string;
  name: string;
  // No discord_id: the API does not expose it in public profiles
  // (issue #47) — the front only needs the username and avatar.
  discord_username: string;
  bio: string;
  photo_url: string;
  instagram: string;
  linkedin: string;
  github: string;
  currently_reading_book_id: string | null;
  role: 'member' | 'admin';
  created_at: string;
}

/**
 * GET /auth/discord/callback response. No token: the session lives in an
 * HttpOnly cookie the API sets (issue #30), never in the JSON body.
 */
export interface LoginResponse {
  user: User;
}
