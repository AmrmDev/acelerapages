import { motion } from 'motion/react';
import { timeAgo } from '@/shared/lib/time';
import { BookCover } from '@/modules/books';
import { useRecentPosts, type Post } from '@/modules/feed';
import type { User } from '@/modules/auth';

/**
 * "Lendo agora" on the profile (discovery: perfil → lendo agora).
 *
 * Source of truth is the user's `currently_reading_book_id` (PATCH /me).
 * The API has no book route, so the title/author are looked up in the
 * recent feed by book_id. If nothing is pinned, the member's latest
 * "lendo agora" post is shown instead.
 */
export function CurrentlyReading({ user }: { user: User }) {
  const { data: posts } = useRecentPosts('all');
  if (!posts) return null;

  const pinnedId = user.currently_reading_book_id;
  const pinned = pinnedId ? posts.find((p) => p.book_id === pinnedId) : undefined;
  const latest = posts.find((p) => p.user_id === user.id && p.type === 'reading');
  const book: Post | undefined = pinned ?? latest;
  if (!book) return null;

  const progress = latest && latest.book_id === book.book_id
    ? [latest.page && `p. ${latest.page}`, latest.chapter && `cap. ${latest.chapter}`].filter(Boolean).join(' · ')
    : '';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover="hover"
      className="flex items-center gap-4 rounded-3xl bg-surface p-3 pr-5 shadow-card"
    >
      <motion.span variants={{ hover: { rotate: -6, y: -3 } }} className="block">
        <BookCover title={book.book_title} author={book.book_author} size="sm" />
      </motion.span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-[12px] font-medium text-accent-text">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-accent" />
          </span>
          Lendo agora
        </p>
        <p className="mt-1 truncate font-serif text-xl font-semibold italic leading-tight">{book.book_title}</p>
        <p className="truncate text-[13px] text-muted">
          {book.book_author}
          {progress && <> · {progress}</>}
          {latest && latest.book_id === book.book_id && <> · {timeAgo(latest.created_at)}</>}
        </p>
      </div>
    </motion.div>
  );
}
