import { useEffect, useState, type KeyboardEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getBookOfTheWeek, listSuggestions, suggestBook, vote } from '../api';
import type { SuggestValues } from '../model/rules';
import { cachedCoverId, coverKey, findCoverId, searchBooks, type OpenLibraryBook } from '../openLibrary';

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

/** The value after the person stops typing for `ms`. */
function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Combobox behaviour of a book title field backed by the Open Library search. */
export function useBookAutocomplete(id: string, title: string, onPick: (b: OpenLibraryBook) => void) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const query = useDebounced(title, 350);
  const search = useBookSearch(open ? query : '');
  const results = search.data ?? [];
  const listOpen = open && title.trim().length >= 3;
  const notFound = listOpen && query === title && !search.isFetching && (search.isError || search.data?.length === 0);
  const pick = (b: OpenLibraryBook) => {
    onPick(b);
    setOpen(false);
    setActive(-1);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!listOpen) return;
    // Esc closes even while the search is still loading (no results yet).
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (results.length === 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const d = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + d + results.length) % results.length);
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      pick(results[active]);
    }
  };
  return {
    notFound,
    onType: () => {
      setOpen(true);
      setActive(-1);
    },
    close: () => setOpen(false),
    inputProps: {
      onKeyDown,
      autoComplete: 'off',
      role: 'combobox',
      'aria-autocomplete': 'list' as const,
      'aria-expanded': listOpen && results.length > 0,
      'aria-controls': id,
      'aria-activedescendant': listOpen && active >= 0 ? `${id}-${active}` : undefined,
    },
    listProps: { id, open: listOpen, books: results, loading: search.isFetching, active, onPick: pick, onHover: setActive },
  };
}
