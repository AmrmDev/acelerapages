/** Mirrors handlers.go publicUser (domain/user.go). */
export interface User {
  id: string;
  name: string;
  discord_id: string;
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

/** GET /auth/discord/callback response. */
export interface LoginResponse {
  user: User;
  token: string;
}
