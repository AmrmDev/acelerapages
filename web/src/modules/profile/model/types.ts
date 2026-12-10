import type { User } from '@/modules/auth';
import type { Post } from '@/modules/feed';

/** Mirrors handlers.go profileResponse (domain.Profile). */
export interface Profile {
  user: User;
  current_streak: number;
  longest_streak: number;
  books_read: number; // distinct books the user reviewed
  reviews: Post[]; // latest 10 reviews
}

/** PATCH /me body. Omitted fields are left unchanged. */
export interface UpdateProfileInput {
  bio?: string;
  photo_url?: string;
  instagram?: string;
  linkedin?: string;
  github?: string;
  currently_reading_book_id?: string;
}
