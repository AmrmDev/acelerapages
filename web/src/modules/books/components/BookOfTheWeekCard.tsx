import { motion } from 'motion/react';
import { Link } from 'react-router';
import { AnimatedNumber } from '@/shared/motion/AnimatedNumber';
import { IconArrowUpRight } from '@/shared/ui';
import { useBookOfTheWeek } from '../hooks';
import { BookCover } from './BookCover';
import { plural } from '@/shared/lib/plural';

/** Compact card for the side rail. The whole card is the link. */
export function BookOfTheWeekCard() {
  const { data } = useBookOfTheWeek();
  const s = data?.suggestion;

  return (
    <Link to="/livro-da-semana" className="block">
      <motion.div
        initial="rest"
        animate="rest"
        whileHover="hover"
        className="rounded-[28px] bg-surface p-5 shadow-card"
      >
        <div className="flex items-center justify-between text-muted">
          <p className="text-[13px] font-medium">Livro da semana</p>
          <IconArrowUpRight size={18} />
        </div>
        {s?.book ? (
          <div className="mt-4 flex items-center gap-4">
            <motion.span variants={{ rest: { rotate: -4, y: 0 }, hover: { rotate: 0, y: -4 } }} className="block">
              <BookCover title={s.book.title} author={s.book.author} coverUrl={s.book.cover_url} size="sm" />
            </motion.span>
            <div className="min-w-0">
              <p className="font-serif text-xl font-semibold italic leading-tight">{s.book.title}</p>
              <p className="text-[13px] text-muted">{s.book.author}</p>
              <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-semibold text-accent-text">
                <AnimatedNumber value={data!.votes} /> {plural(data!.votes, 'voto', 'votos')} · liderando
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">Ninguém votou ainda. Vote no próximo →</p>
        )}
      </motion.div>
    </Link>
  );
}
