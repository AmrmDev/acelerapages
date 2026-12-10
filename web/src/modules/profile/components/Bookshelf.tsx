import { motion } from 'motion/react';
import { BookCover } from '@/modules/books';
import { RatingStars, type Post } from '@/modules/feed';

/**
 * Shelf of reviewed books ("livros lidos" = books the member reviewed).
 * Built from the profile's latest reviews (the API returns up to 10).
 */
export function Bookshelf({ reviews }: { reviews: Post[] }) {
  const seen = new Set<string>();
  const books = reviews.filter((r) => !seen.has(r.book_id) && seen.add(r.book_id));
  if (!books.length) return null;

  return (
    <div className="relative">
      <div className="flex items-end gap-3 overflow-x-auto px-2 pb-4 pt-6 [scrollbar-width:none]">
        {books.map((b, i) => (
          <motion.div
            key={b.book_id}
            className="group flex shrink-0 flex-col items-center gap-2"
            initial={{ y: 30, opacity: 0, rotate: i % 2 ? 4 : -4 }}
            animate={{ y: 0, opacity: 1, rotate: i % 3 === 0 ? -2 : i % 3 === 1 ? 1.5 : 0 }}
            transition={{ type: 'spring', stiffness: 160, damping: 16, delay: 0.1 + i * 0.06 }}
            whileHover={{ y: -12, rotate: 0, scale: 1.04 }}
          >
            <BookCover title={b.book_title} author={b.book_author} size="md" />
            <RatingStars value={b.rating} size={11} />
          </motion.div>
        ))}
      </div>
      {/* the shelf */}
      <div className="h-3 rounded-full bg-gradient-to-b from-line to-surface-2 shadow-[0_10px_20px_-10px] shadow-black/40" />
    </div>
  );
}
