import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addPostComment, deletePostComment, getPostComments, likePost, unlikePost } from '../api';
import type { Post } from '../model/types';

/** A post's comments, oldest first. Only fetched while the section is open. */
export function usePostComments(postId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['post-comments', postId],
    queryFn: () => getPostComments(postId),
    enabled,
  });
}

function useInvalidatePost(postId: string) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['post-comments', postId] });
    qc.invalidateQueries({ queryKey: ['feed'] });
  };
}

export function useAddPostComment(postId: string) {
  const invalidate = useInvalidatePost(postId);
  return useMutation({
    mutationFn: (body: string) => addPostComment(postId, body),
    onSuccess: invalidate,
  });
}

export function useDeletePostComment(postId: string) {
  const invalidate = useInvalidatePost(postId);
  return useMutation({
    mutationFn: (commentId: string) => deletePostComment(postId, commentId),
    onSuccess: invalidate,
  });
}

/** Toggles the like: POST when not liked, DELETE when liked. The feed
 * is re-read after the toggle so the counts come from the API. */
export function useToggleLike(post: Post) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => (post.liked_by_me ? unlikePost(post.id) : likePost(post.id)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}
