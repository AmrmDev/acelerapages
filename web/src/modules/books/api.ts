import { http } from '@/shared/api/client';
import type { BookOfTheWeek, SuggestInput, Suggestion, SuggestionsResponse, Vote, Week } from './model/types';

export const getBookOfTheWeek = () => http.get<BookOfTheWeek>('/book-of-the-week');

export const listSuggestions = (week?: Week) =>
  http.get<SuggestionsResponse>(week ? `/suggestions?week=${encodeURIComponent(week)}` : '/suggestions');

export const suggestBook = (input: SuggestInput) => http.post<Suggestion>('/suggestions', input);

export const vote = (suggestionId: string) => http.post<Vote>('/votes', { suggestion_id: suggestionId });
