import { useState } from 'react';
import { Heart, MessageCircle } from 'lucide-react';
import { timeAgo } from '@/shared/lib/time';
import { commentSchema } from '../model/rules';
import type { Post } from '../model/types';
import { useAddPostComment, useDeletePostComment, usePostComments, useToggleLike } from '../hooks/usePostInteractions';

/**
 * Like button + comment count + expandable comments for one post (#55).
 * The comments section only loads when opened. A comment can be deleted
 * by its author or by an admin (meId / isAdmin come from the feed page).
 */
export function PostInteractions({ post, meId, isAdmin }: { post: Post; meId?: string; isAdmin?: boolean }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const comments = usePostComments(post.id, open);
  const add = useAddPostComment(post.id);
  const remove = useDeletePostComment(post.id);
  const toggleLike = useToggleLike(post);

  const send = () => {
    const parsed = commentSchema.safeParse({ body: draft });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Comentário inválido.');
      return;
    }
    setError('');
    add.mutate(parsed.data.body, { onSuccess: () => setDraft('') });
  };

  return (
    <div className="mt-3 border-t border-line pt-2.5">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => toggleLike.mutate()}
          disabled={toggleLike.isPending}
          aria-label={post.liked_by_me ? 'Descurtir' : 'Curtir'}
          aria-pressed={post.liked_by_me}
          className={
            post.liked_by_me
              ? 'inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-accent-text transition hover:bg-accent-soft'
              : 'inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-muted transition hover:bg-surface-2 hover:text-fg'
          }
        >
          <Heart size={16} className={post.liked_by_me ? 'fill-current' : ''} />
          {post.like_count}
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Comentários"
          className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-muted transition hover:bg-surface-2 hover:text-fg"
        >
          <MessageCircle size={16} />
          {post.comment_count}
        </button>
      </div>

      {open && (
        <div className="mt-3 flex flex-col gap-3">
          {comments.isLoading && <p className="text-[13px] text-muted">Carregando comentários…</p>}
          {comments.isError && (
            <p role="alert" className="text-[13px] text-muted">
              Não foi possível carregar os comentários.
            </p>
          )}
          {comments.data?.comments.map((c) => (
            <div key={c.id} className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px]">
                  <span className="font-semibold">{c.author_name}</span>{' '}
                  <span className="text-muted">{timeAgo(c.created_at)}</span>
                </p>
                <p className="whitespace-pre-line text-[14px] leading-relaxed">{c.body}</p>
              </div>
              {(c.author_id === meId || isAdmin) && (
                <button
                  type="button"
                  onClick={() => remove.mutate(c.id)}
                  disabled={remove.isPending}
                  aria-label={`Excluir comentário de ${c.author_name}`}
                  className="shrink-0 rounded-full px-2 py-1 text-[12px] font-medium text-muted transition hover:bg-surface-2 hover:text-fg"
                >
                  Excluir
                </button>
              )}
            </div>
          ))}
          {comments.data && comments.data.comments.length === 0 && (
            <p className="text-[13px] text-muted">Nenhum comentário ainda. Seja a primeira pessoa a responder.</p>
          )}

          <div className="flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') send();
              }}
              placeholder="Escreva um comentário…"
              aria-label="Escreva um comentário"
              maxLength={1000}
              className="min-w-0 flex-1 rounded-full border border-line bg-surface-2 px-3.5 py-2 text-[14px] outline-none placeholder:text-muted focus:border-accent"
            />
            <button
              type="button"
              onClick={send}
              disabled={add.isPending || draft.trim() === ''}
              className="shrink-0 rounded-full bg-accent px-4 py-2 text-[13px] font-semibold text-accent-fg transition hover:opacity-90 disabled:opacity-40"
            >
              {add.isPending ? 'Enviando…' : 'Enviar'}
            </button>
          </div>
          {error && (
            <p role="alert" className="text-[13px] text-red-600">
              {error}
            </p>
          )}
          {add.isError && (
            <p role="alert" className="text-[13px] text-red-600">
              Não foi possível comentar. Tente de novo.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
