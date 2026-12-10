import { motion } from 'motion/react';
import { Link } from 'react-router';
import { AnimatedNumber } from '@/shared/motion/AnimatedNumber';
import { Tilt } from '@/shared/motion/Tilt';
import { Button, IconBook, IconSparkles } from '@/shared/ui';
import { useBookOfTheWeek, useSuggestions } from '../hooks';
import { BookCover } from './BookCover';
import { plural } from '@/shared/lib/plural';

/**
 * Feed hero: the book of the week (most voted of the current week, live)
 * and the state of this week's ballot. Shark Blue, the app's signature.
 */
export function WeekBanner() {
  const { data } = useBookOfTheWeek();
  const { data: suggestions } = useSuggestions();
  const s = data?.suggestion;
  const totalVotes = suggestions?.reduce((n, x) => n + x.vote_count, 0) ?? 0;

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#0d4fb0] via-accent to-[#4aa3ff] p-6 text-white sm:p-8"
    >
      {/* soft light + grain of stripes, like paint under showroom light */}
      <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-white/25 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background:repeating-linear-gradient(115deg,#fff_0_2px,transparent_2px_14px)]" />

      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[12px] font-semibold backdrop-blur">
            <IconBook size={14} /> Livro da semana
          </p>

          {s?.book ? (
            <>
              <h2 className="mt-4 font-serif text-4xl font-semibold italic leading-[0.95] tracking-tight sm:text-5xl">{s.book.title}</h2>
              <p className="mt-2 text-white/80">{s.book.author}</p>
            </>
          ) : (
            <>
              <h2 className="mt-4 text-4xl font-bold tracking-tighter sm:text-5xl">Ainda em aberto.</h2>
              <p className="mt-2 text-white/80">O mais votado da semana vira o livro da semana.</p>
            </>
          )}

          <div className="mt-5 flex flex-wrap gap-2 text-[13px] font-medium">
            <span className="rounded-full bg-black/15 px-3 py-1.5">
              <AnimatedNumber value={suggestions?.length ?? 0} /> {plural(suggestions?.length ?? 0, 'sugestão', 'sugestões')}
            </span>
            <span className="rounded-full bg-black/15 px-3 py-1.5">
              <AnimatedNumber value={totalVotes} /> {plural(totalVotes, 'voto', 'votos')} na semana
            </span>
            {s && (
              <span className="rounded-full bg-white px-3 py-1.5 text-accent-text">
                <AnimatedNumber value={data!.votes} /> liderando
              </span>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <Link to="/livro-da-semana" tabIndex={-1}>
              <Button className="bg-white text-[#0d4fb0]">Ver votação</Button>
            </Link>
            {s?.book?.pdf_url && (
              <a href={s.book.pdf_url} target="_blank" rel="noreferrer" tabIndex={-1}>
                <Button className="bg-white/15 text-white backdrop-blur hover:bg-white/25">
                  <IconBook size={16} /> Ler agora
                </Button>
              </a>
            )}
            <Link to="/sugerir" tabIndex={-1}>
              <Button variant="ghost" className="text-white/85 hover:bg-white/10 hover:text-white">
                <IconSparkles size={15} /> Sugerir
              </Button>
            </Link>
          </div>
        </div>

        {s?.book && (
          <motion.div
            initial={{ rotate: 14, y: 30, opacity: 0 }}
            animate={{ rotate: 6, y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 0.15 }}
            className="hidden shrink-0 sm:block"
          >
            <Tilt>
              <BookCover title={s.book.title} author={s.book.author} coverUrl={s.book.cover_url} size="md" className="shadow-2xl shadow-black/40" />
            </Tilt>
          </motion.div>
        )}
      </div>
    </motion.section>
  );
}
