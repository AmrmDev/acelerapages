import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getBookOfTheWeek, listSuggestions, suggestBook, vote } from '../api';
import type { SuggestValues } from '../model/rules';
import { cachedCoverId, coverKey, findCoverId, searchBooks } from '../openLibrary';

/** BookService.BookOfTheWeek — public route. */
export function useBookOfTheWeek() {
  return useQuery({ queryKey: ['book-of-the-week'], queryFn: getBookOfTheWeek });
}

/** BookService.ListSuggestions — current week, most voted first. */
export function useSuggestions() {
  return useQuery({
    queryKey: ['suggestions'],
    queryFn: () => listSuggestions(),
    select: (d) => d.suggestions,
  });
}

/** BookService.SuggestBook. The same book twice in a week → 400. */
export function useSuggestBook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: SuggestValues) => suggestBook(v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['suggestions'] }),
  });
}

/**
 * BookService.Vote — one vote per person per week, no changing it.
 * The API has no "did I vote?" route, so a 409 is how the front learns it.
 * Voting also counts for the streak.
 */
export function useVote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (suggestionId: string) => vote(suggestionId),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['suggestions'] });
      qc.invalidateQueries({ queryKey: ['book-of-the-week'] });
      qc.invalidateQueries({ queryKey: ['streak'] });
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}

/**
 * Real cover from Open Library for a book the API has no cover_url for.
 * 0 means "none found": the generated cover stays. Answers are remembered
 * in localStorage, so each book is searched once per browser.
 */
export function useOpenLibraryCover(title: string, author: string, enabled = true) {
  const ok = enabled && title.trim().length > 1;
  return useQuery({
    queryKey: ['ol-cover', coverKey(title, author)],
    queryFn: ({ signal }) => findCoverId(title, author, signal),
    enabled: ok,
    initialData: ok ? cachedCoverId(title, author) : undefined,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}

/** Open Library search while typing a suggestion (debounced by the caller). */
export function useBookSearch(query: string) {
  const q = query.trim();
  return useQuery({
    queryKey: ['ol-search', q.toLowerCase()],
    queryFn: ({ signal }) => searchBooks(q, signal),
    enabled: q.length >= 3,
    staleTime: 5 * 60_000,
    retry: false,
  });
}
