import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getBookOfTheWeek, listSuggestions, suggestBook, vote } from '../api';
import type { SuggestValues } from '../model/rules';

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
