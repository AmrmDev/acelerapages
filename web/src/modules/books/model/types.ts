/** Mirrors domain/book.go, suggestion.go, vote.go and their handlers. */

export type Week = string; // ISO week, e.g. "2026-W50"

export interface Book {
  id: string;
  title: string;
  author: string;
  cover_url: string;
  synopsis: string;
  pdf_url: string; // public domain / authorized copy only; may be empty
  source: string;
  created_at: string;
}

export interface Suggestion {
  id: string;
  book_id: string;
  book: Book | null;
  suggested_by: string; // user id
  week: Week;
  reason: string;
  vote_count: number;
  created_at: string;
}

export interface SuggestionsResponse {
  suggestions: Suggestion[];
}

export interface Vote {
  id: string;
  user_id: string;
  suggestion_id: string;
  week: Week;
  created_at: string;
}

/** GET /book-of-the-week: most voted suggestion of the current week. */
export interface BookOfTheWeek {
  week: Week;
  votes: number;
  suggestion: Suggestion | null; // null while nobody voted
}

export interface SuggestInput {
  title: string;
  author: string;
  reason: string;
}
