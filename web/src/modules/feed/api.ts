import { http } from '@/shared/api/client';
import type { CreatePostInput, FeedFilter, FeedResponse, Post } from './model/types';

export const FEED_PAGE_SIZE = 20;

export function getFeed(filter: FeedFilter, offset: number) {
  const q = new URLSearchParams({ limit: String(FEED_PAGE_SIZE), offset: String(offset) });
  if (filter !== 'all') q.set('type', filter);
  return http.get<FeedResponse>(`/feed?${q}`);
}

export function createPost(input: CreatePostInput) {
  return http.post<Post>('/posts', input);
}

/**
 * Latest posts in one call (the API caps limit at 100). Used to look up a
 * book's title/author by id — the API has no book route yet.
 */
export function getRecentPosts(filter: FeedFilter, limit = 100) {
  const q = new URLSearchParams({ limit: String(limit), offset: '0' });
  if (filter !== 'all') q.set('type', filter);
  return http.get<FeedResponse>(`/feed?${q}`);
}
