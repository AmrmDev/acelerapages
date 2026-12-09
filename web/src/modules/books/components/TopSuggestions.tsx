import { motion } from 'motion/react';
import { Link } from 'react-router';
import { AnimatedNumber } from '@/shared/motion/AnimatedNumber';
import { list, rise } from '@/shared/motion/presets';
import { HoverIcon, IconArrowUpRight } from '@/shared/ui';
import { useSuggestions } from '../hooks';
import { BookCover } from './BookCover';
import { HoverCard } from '@/shared/motion/HoverCard';

/** Side-rail preview of this week's ballot: top 3 with vote bars. */
export function TopSuggestions() {
  const { data: suggestions } = useSuggestions();
  if (!suggestions) return null;
  const top = suggestions.slice(0, 3);
  const max = Math.max(1, ...top.map((s) => s.vote_count));

  return (
    <HoverCard tilt={2} className="rounded-[28px] bg-[#5e5ce6] p-5 text-white shadow-card">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Votação da semana</h2>
          <p className="text-[13px] text-white/85">
            {suggestions.length} {suggestions.length === 1 ? 'sugestão' : 'sugestões'}
          </p>
        </div>
        <HoverIcon>
          <Link
            to="/livro-da-semana"
            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold text-[#3b39b8] shadow-card"
          >
            Votar <IconArrowUpRight size={14} />
          </Link>
        </HoverIcon>
      </div>
      {top.length === 0 ? (
        <p className="text-sm text-white/90">
          Ninguém sugeriu ainda.{' '}
          <Link to="/sugerir" className="font-semibold text-white underline underline-offset-4">
            Sugira o primeiro
          </Link>
        </p>
      ) : (
        <motion.ol variants={list} initial="hidden" animate="show" className="flex flex-col gap-3">
          {top.map((s, i) => (
            <motion.li key={s.id} variants={rise} className="flex items-center gap-3">
              <span className="w-3 text-center text-[13px] font-bold text-white/80">{i + 1}</span>
              <BookCover title={s.book?.title ?? ''} author={s.book?.author ?? ''} coverUrl={s.book?.cover_url} size="xs" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-[14px] font-semibold italic">{s.book?.title}</p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/20">
                  <motion.div
                    className="h-full origin-left rounded-full bg-white"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: s.vote_count / max }}
                    transition={{
                      type: 'spring',
                      stiffness: 70,
                      damping: 18,
                      delay: 0.2 + i * 0.08,
                    }}
                  />
                </div>
              </div>
              <AnimatedNumber value={s.vote_count} className="w-6 text-right text-sm font-bold tabular-nums" />
            </motion.li>
          ))}
        </motion.ol>
      )}
    </HoverCard>
  );
}
