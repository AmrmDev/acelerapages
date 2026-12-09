import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createPost } from '../api';
import type { PostFormValues } from '../model/rules';

/**
 * PostService.CreatePost. Posting records reading activity on the API,
 * so the streak and the profile are refreshed along with the feed.
 */
export function useCreatePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: PostFormValues) =>
      createPost({
        title: v.title.trim(),
        author: v.author.trim(),
        type: v.type,
        text: v.text.trim(),
        ...(v.type === 'review' ? { rating: v.rating } : { page: v.page, chapter: v.chapter?.trim() || undefined }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['feed'] });
      qc.invalidateQueries({ queryKey: ['streak'] });
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}
