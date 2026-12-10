import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { coverImageUrl } from '../openLibrary';
import { coverPalette } from './BookCover';
import { RealCover } from './RealCover';

/**
 * Live preview of the book being suggested: what you type in the form shows
 * up on the cover. Colours are the same every cover in the app gets, and
 * settle after a short pause so they don't flicker on each keystroke.
 * Decorative (the form fields carry the information).
 */
export function CoverPreview({ title, author, coverId }: { title: string; author: string; coverId?: number }) {
  const [settled, setSettled] = useState({ title, author });
  useEffect(() => {
    const t = setTimeout(() => setSettled({ title, author }), 450);
    return () => clearTimeout(t);
  }, [title, author]);
  const [bg, blob, ink] = coverPalette(settled.title, settled.author);
  const empty = !title.trim();
  const size = title.length > 48 ? 'text-[1.3rem]' : title.length > 24 ? 'text-[1.6rem]' : 'text-[1.95rem]';

  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0, y: 30, rotate: -6 }}
      animate={{ opacity: 1, y: 0, rotate: -3 }}
      whileHover={{ rotate: 0, y: -6 }}
      transition={{ type: 'spring', stiffness: 140, damping: 15 }}
      className="relative h-[21rem] w-[14rem]"
    >
      {/* pages peeking out on the right */}
      <span className="absolute inset-y-2 -right-2 left-4 rounded-r-[16px] bg-[#e9e2d3] shadow-xl" />
      <span className="absolute inset-y-3 -right-1 left-4 rounded-r-[16px] bg-[#f6f1e6] shadow-[inset_2px_0_3px_rgb(0_0_0/0.12)]" />

      <motion.div
        animate={{ backgroundColor: bg, color: ink }}
        transition={{ duration: 0.6 }}
        className="relative flex h-full flex-col justify-between overflow-hidden rounded-[16px] p-5 pl-7 shadow-2xl shadow-black/50"
      >
        <span className="absolute inset-y-0 left-0 w-3.5 bg-black/25" />
        <motion.span animate={{ backgroundColor: blob }} transition={{ duration: 0.6 }} className="absolute -right-14 -top-14 size-44 rounded-full opacity-85" />

        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={empty ? 'empty' : 'title'}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: empty ? 0.45 : 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`relative font-serif ${size} font-semibold italic leading-[1.02] [overflow-wrap:anywhere]`}
          >
            {empty ? 'Seu livro' : title}
          </motion.p>
        </AnimatePresence>

        <p className="relative text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ opacity: author.trim() ? 0.85 : 0.4 }}>
          {author.trim() || 'Autor'}
        </p>

        {/* Picked from the Open Library suggestions: the real cover fades in on top. */}
        {coverId ? <RealCover key={coverId} src={coverImageUrl(coverId, 'M')} onFail={() => undefined} reveal /> : null}
      </motion.div>
    </motion.div>
  );
}
