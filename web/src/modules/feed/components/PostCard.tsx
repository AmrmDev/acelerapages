import { motion } from 'motion/react';
import { Link } from 'react-router';
import { timeAgo } from '@/shared/lib/time';
import { rise } from '@/shared/motion/presets';
import { Avatar, IconBookmark, IconCheck } from '@/shared/ui';
import { BookCover } from '@/modules/books';
import { AuthorAvatar, AuthorStreak } from '@/modules/profile';
import type { Post } from '../model/types';
import { RatingStars } from './RatingStars';
import { PostInteractions } from './PostInteractions';

const verb = { review: 'resenhou', reading: 'está lendo' };

/** Own "lendo agora" posts can be pinned as the profile's currently-reading book (PATCH /me). */
export interface PinAction {
  pinned: boolean;
  pending: boolean;
  onPin: () => void;
}

/**
 * One feed entry. Clean layout: who + what on one line, the text, and the
 * book below it. The API sends the author's name but no photo: `photo`
 * is passed where it is known, otherwise AuthorAvatar reads the profile.
 * Pinning (own "lendo agora" posts) lives in the card's own footer.
 * Likes and comments live in PostInteractions, below the book.
 */
export function PostCard({ post, photo, pin, meId, isAdmin }: { post: Post; photo?: string; pin?: PinAction; meId?: string; isAdmin?: boolean }) {
  const progress =
    post.type === 'reading' && [post.page && `p. ${post.page}`, post.chapter && `cap. ${post.chapter}`].filter(Boolean).join(' · ');

  return (
    <motion.article variants={rise} layout="position" className="group flex gap-3.5 rounded-3xl bg-surface p-5 shadow-card">
      <Link to={`/users/${post.user_id}`} className="shrink-0">
        <motion.span whileHover={{ scale: 1.08 }} className="block">
          {photo ? <Avatar name={post.user_name || '?'} src={photo} size={40} /> : <AuthorAvatar userId={post.user_id} name={post.user_name || '?'} size={40} />}
        </motion.span>
      </Link>

      <div className="min-w-0 flex-1">
        <header className="flex items-baseline justify-between gap-3">
          <p className="truncate text-[15px]">
            <Link to={`/users/${post.user_id}`} className="font-semibold hover:underline">
              {post.user_name}
            </Link>{' '}
            <span className="text-muted">{verb[post.type]}</span> <AuthorStreak userId={post.user_id} />
          </p>
          <time dateTime={post.created_at} className="shrink-0 text-[12px] text-muted">
            {timeAgo(post.created_at)}
          </time>
        </header>

        <p className="mt-1.5 whitespace-pre-line text-[15px] leading-relaxed">{post.text}</p>

        <div className="mt-3 flex items-center gap-3">
          <motion.span whileHover={{ rotate: -6, y: -2 }} className="block shrink-0">
            <BookCover title={post.book_title} author={post.book_author} size="xs" />
          </motion.span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-serif text-[15px] font-semibold italic leading-tight">{post.book_title}</p>
            <p className="flex items-center gap-2 text-[12px] text-muted">
              <span className="truncate">{post.book_author}</span>
              {post.type === 'review' && <RatingStars value={post.rating} size={12} />}
            </p>
            {/* own line, never clipped: a long chapter name wraps */}
            {progress && (
              <p className="mt-1 w-fit max-w-full rounded-xl bg-accent-soft px-2 py-px text-[12px] font-medium leading-snug text-accent-text [overflow-wrap:anywhere]">
                {progress}
              </p>
            )}
          </div>
        </div>

        <PostInteractions post={post} meId={meId} isAdmin={isAdmin} />

        {/* the card's own footer: pinning never competes with the book for space */}
        {pin && (
          <footer className="mt-3 flex justify-end border-t border-line pt-2.5">
            <motion.button
              type="button"
              onClick={() => !(pin.pinned || pin.pending) && pin.onPin()}
              aria-disabled={pin.pinned || pin.pending || undefined}
              title={pin.pinned ? 'Já está no seu perfil' : undefined}
              initial="rest"
              animate="rest"
              whileHover={pin.pinned ? { x: [0, -2, 2, -1, 0] } : { y: -1, scale: 1.04 }}
              whileTap={pin.pinned ? { x: [0, -4, 4, -2, 0] } : { scale: 0.94 }}
              className={
                pin.pinned
                  ? 'inline-flex h-7 items-center gap-1 rounded-full bg-accent-soft px-2.5 text-[12px] font-medium text-accent-text'
                  : 'inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium text-muted transition hover:bg-surface-2 hover:text-fg'
              }
            >
              {pin.pinned ? <IconCheck size={12} /> : <IconBookmark size={13} />}
              {pin.pinned ? 'No seu perfil' : pin.pending ? 'Fixando…' : 'Fixar no perfil'}
            </motion.button>
          </footer>
        )}
      </div>
    </motion.article>
  );
}
