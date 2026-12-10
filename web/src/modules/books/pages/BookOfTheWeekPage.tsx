import { ExternalLink } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router';
import { errorMessage } from '@/shared/api/errors';
import { AnimatedNumber } from '@/shared/motion/AnimatedNumber';
import { list, rise } from '@/shared/motion/presets';
import { Tilt } from '@/shared/motion/Tilt';
import { Button, ErrorNote, IconBook, IconSparkles, PagesLoader } from '@/shared/ui';
import { startDiscordLogin, useAuth } from '@/modules/auth';
import { useBookOfTheWeek } from '../hooks';
import { BookCover } from '../components/BookCover';
import { SuggestionList } from '../components/SuggestionList';
import { VotingGuide } from '../components/VotingGuide';

/**
 * Book of the week (public) + this week's vote (members only).
 * The API returns the most voted suggestion of the current week, live —
 * so the hero says "liderando".
 */
export function BookOfTheWeekPage() {
  const { isAuthenticated } = useAuth();
  const { data, isLoading, error } = useBookOfTheWeek();
  const s = data?.suggestion;

  return (
    <div className="flex flex-col gap-12">
      <section className="relative">
        <p className="text-[13px] font-medium text-muted">Livro da semana</p>

        {isLoading && <PagesLoader label="Buscando o livro da semana…" />}
        {error && <ErrorNote>{errorMessage(error)}</ErrorNote>}

        {data && !s?.book && (
          <motion.div variants={list} initial="hidden" animate="show" className="mt-4">
            <motion.h1 variants={rise} className="text-5xl font-bold tracking-tighter sm:text-7xl">
              Ainda em aberto.
            </motion.h1>
            <motion.p variants={rise} className="mt-4 max-w-md text-lg text-muted">
              Ninguém votou nesta semana. O livro mais votado aparece aqui.
            </motion.p>
          </motion.div>
        )}

        {s?.book && (
          <motion.div variants={list} initial="hidden" animate="show" className="mt-6 flex flex-col gap-10 sm:flex-row sm:items-center">
            <motion.div
              variants={{ hidden: { opacity: 0, rotate: -12, y: 30 }, show: { opacity: 1, rotate: -4, y: 0, transition: { type: 'spring', stiffness: 120, damping: 14 } } }}
              className="relative shrink-0 self-start sm:self-auto"
            >
              <div className="absolute inset-6 -z-10 rounded-full bg-accent/40 blur-3xl" />
              <Tilt>
                <BookCover title={s.book.title} author={s.book.author} coverUrl={s.book.cover_url} size="lg" />
              </Tilt>
            </motion.div>

            <div className="min-w-0 flex-1">
              <motion.span variants={rise} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-[12px] font-semibold text-accent-fg">
                <AnimatedNumber value={data!.votes} /> {data!.votes === 1 ? 'voto' : 'votos'} · liderando
              </motion.span>
              <motion.h1 variants={rise} className="mt-4 font-serif text-5xl font-semibold italic leading-[0.95] tracking-tight sm:text-7xl">
                {s.book.title}
              </motion.h1>
              <motion.p variants={rise} className="mt-3 text-lg text-muted">
                {s.book.author}
              </motion.p>
              {s.book.synopsis && (
                <motion.p variants={rise} className="mt-5 max-w-xl text-[15px] leading-relaxed">
                  {s.book.synopsis}
                </motion.p>
              )}
              <motion.div variants={rise} className="mt-7 flex flex-wrap items-center gap-3">
                {s.book.pdf_url ? (
                  <a href={s.book.pdf_url} target="_blank" rel="noreferrer">
                    <Button variant="accent" size="lg" tabIndex={-1}>
                      <IconBook size={18} /> Ler agora <ExternalLink className="size-3.5 opacity-70" />
                    </Button>
                  </a>
                ) : (
                  <span className="text-sm text-muted">Sem cópia em domínio público. Procure na biblioteca ou na livraria.</span>
                )}
                {s.book.source && <span className="text-[12px] text-muted">{s.book.source}</span>}
              </motion.div>
            </div>
          </motion.div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Votação da semana</h2>
            <p className="text-sm text-muted">Um voto por pessoa. Votar também conta para a sua sequência.</p>
          </div>
          {isAuthenticated && (
            <Link to="/sugerir" tabIndex={-1}>
              <Button variant="soft" size="sm">
                <IconSparkles size={15} /> Sugerir
              </Button>
            </Link>
          )}
        </div>

        {isAuthenticated ? (
          <>
            <VotingGuide />
            <SuggestionList />
          </>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-3xl bg-surface p-5 shadow-card sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">Entre com o Discord do AceleraDev para ver as sugestões e votar.</p>
            <Button onClick={() => startDiscordLogin('/livro-da-semana')}>Entrar com Discord</Button>
          </div>
        )}
      </section>
    </div>
  );
}
