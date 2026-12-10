import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/shared/lib/cn';
import type { OpenLibraryBook } from '../openLibrary';
import { coverImageUrl } from '../openLibrary';

/**
 * Open Library results under the title field of "Sugerir". Picking one
 * fills title and author with the catalogue spelling (fewer duplicates like
 * "o alienista" vs "O Alienista"). Purely a helper: the person can ignore
 * it and type anything, and what is sent to the API is still the form.
 */
export function BookSuggestions({
  id,
  open,
  books,
  loading,
  active,
  onPick,
  onHover,
}: {
  id: string;
  open: boolean;
  books: OpenLibraryBook[];
  loading: boolean;
  active: number;
  onPick: (b: OpenLibraryBook) => void;
  onHover: (i: number) => void;
}) {
  const visible = open && (loading || books.length > 0);
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.15 }}
          className="absolute left-0 top-full z-30 mt-2 w-[min(26rem,calc(100vw-3rem))] overflow-hidden rounded-2xl bg-surface shadow-pop"
        >
          <ul id={id} role="listbox" aria-label="Livros do Open Library" className="max-h-80 overflow-y-auto p-1.5">
            {loading && books.length === 0 ? (
              <li className="px-3 py-3 text-[13px] text-muted" role="presentation">
                Procurando livros…
              </li>
            ) : (
              books.map((b, i) => (
                <li
                  key={b.key}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  // mousedown, not click: picking must happen before the input blurs
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onPick(b);
                  }}
                  onMouseEnter={() => onHover(i)}
                  className={cn('flex cursor-pointer items-center gap-3 rounded-xl p-2', i === active && 'bg-surface-2')}
                >
                  <span className="relative h-12 w-9 shrink-0 overflow-hidden rounded-md bg-surface-2">
                    {b.coverId && (
                      <img src={coverImageUrl(b.coverId, 'S')} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{b.title}</span>
                    <span className="block truncate text-[12px] text-muted">
                      {b.author || 'Autor desconhecido'}
                      {b.year ? ` · ${b.year}` : ''}
                    </span>
                  </span>
                </li>
              ))
            )}
          </ul>
          <p className="px-4 pb-2 pt-1 text-[11px] text-muted">
            Sugestões do <span className="font-medium">Open Library</span>
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
