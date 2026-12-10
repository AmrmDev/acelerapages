import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { FEED_PAGE_SIZE, getFeed } from '../api';
import type { FeedFilter } from '../model/types';

/** Chronological feed with offset pagination (PostService.ListFeed). */
export function useFeed(filter: FeedFilter) {
  return useInfiniteQuery({
    queryKey: ['feed', filter],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => getFeed(filter, pageParam),
    getNextPageParam: (last, pages) =>
      last.posts.length < FEED_PAGE_SIZE ? undefined : pages.length * FEED_PAGE_SIZE,
    select: (data) => data.pages.flatMap((p) => p.posts),
    // Switching tabs keeps the old list on screen until the new one arrives,
    // so the page never collapses (and the browser never yanks the scroll up).
    placeholderData: keepPreviousData,
  });
}
