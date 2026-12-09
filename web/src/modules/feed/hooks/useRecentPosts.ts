import { useQuery } from '@tanstack/react-query';
import { getRecentPosts } from '../api';
import type { FeedFilter } from '../model/types';

/** The last 100 posts (any type by default), cached under the feed key. */
export function useRecentPosts(filter: FeedFilter = 'all') {
  return useQuery({
    queryKey: ['feed', 'recent', filter],
    queryFn: () => getRecentPosts(filter),
    select: (d) => d.posts,
  });
}
