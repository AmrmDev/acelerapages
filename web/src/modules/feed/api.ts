import { http } from '@/shared/api/client';
import type { CommentsResponse, CreatePostInput, FeedFilter, FeedResponse, Post, PostComment } from './model/types';

export const FEED_PAGE_SIZE = 20;

export function getFeed(filter: FeedFilter, offset: number) {
  const q = new URLSearchParams({ limit: String(FEED_PAGE_SIZE), offset: String(offset) });
  if (filter !== 'all') q.set('type', filter);
  return http.get<FeedResponse>(`/feed?${q}`);
}

export function createPost(input: CreatePostInput) {
  return http.post<Post>('/posts', input);
}

export function getPost(postId: string) {
  return http.get<Post>(`/posts/${postId}`);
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

/** Comments and likes on a post (#55). */

export function getPostComments(postId: string) {
  return http.get<CommentsResponse>(`/posts/${postId}/comments`);
}

export function addPostComment(postId: string, body: string) {
  return http.post<PostComment>(`/posts/${postId}/comments`, { body });
}

export function deletePostComment(postId: string, commentId: string) {
  return http.delete<void>(`/posts/${postId}/comments/${commentId}`);
}

export function likePost(postId: string) {
  return http.post<{ liked: boolean }>(`/posts/${postId}/like`, {});
}

export function unlikePost(postId: string) {
  return http.delete<{ liked: boolean }>(`/posts/${postId}/like`);
}
