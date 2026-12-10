import { useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { Link } from 'react-router';
import { ApiError, errorMessage } from '@/shared/api/errors';
import { cn } from '@/shared/lib/cn';
import { AnimatedNumber } from '@/shared/motion/AnimatedNumber';
import { Burst } from '@/shared/motion/Burst';
import { list, rise, spring } from '@/shared/motion/presets';
import { Button, EmptyState, ErrorNote, IconCheck, IconSparkles, PagesLoader } from '@/shared/ui';
import { UserName } from '@/modules/profile';
import { useSuggestions, useVote } from '../hooks';
import type { Suggestion } from '../model/types';
import { BookCover } from './BookCover';

/**
 * The API has no "did I vote?" route. The front remembers, per week, in this
 * browser (localStorage, so a new tab or a reload still knows), the vote it
 * just made — or that a 409 told it about. Signing out forgets it.
 */
const votedKey = (week: string) => `pages.voted.${week}`;
const readVoted = (week: string) => localStorage.getItem(votedKey(week));

/** This week's ballot. Rows re-rank themselves with a layout animation as votes come in. */
export function SuggestionList() {
  const { data: suggestions, isLoading, error } = useSuggestions();
  const voteMutation = useVote();
  const week = suggestions?.[0]?.week ?? '';
  const [voted, setVoted] = useState<string | null>(null);
  const [fire, setFire] = useState(0);
  // Error prevention (Nielsen #5): a vote can't be changed, so it takes two steps.
  const [confirming, setConfirming] = useState<string | null>(null);
  const votedFor = voted ?? (week ? readVoted(week) : null);

  if (isLoading) return <PagesLoader label="Carregando a votação…" />;
  if (error) return <ErrorNote>{errorMessage(error)}</ErrorNote>;
  if (!suggestions?.length)
    return (
      <EmptyState title="Nenhuma sugestão nesta semana" icon={<IconSparkles size={24} />}>
        Seja a primeira pessoa a sugerir.{' '}
        <Link to="/sugerir" className="font-medium text-fg underline underline-offset-4">
          Sugerir livro
        </Link>
      </EmptyState>
    );

  const total = suggestions.reduce((n, s) => n + s.vote_count, 0);

  const remember = (w: string, id: string) => {
    localStorage.setItem(votedKey(w), id);
    setVoted(id);
  };

  const onVote = (s: Suggestion) => {
    setConfirming(null);
    voteMutation.mutate(s.id, {
      onSuccess: () => {
        remember(s.week, s.id);
        setFire((f) => f + 1);
      },
      onError: (err) => {
        if (err instanceof ApiError && err.isAlreadyVoted) remember(s.week, 'unknown');
      },
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {voteMutation.error && !(voteMutation.error instanceof ApiError && voteMutation.error.isAlreadyVoted) && (
        <ErrorNote>{errorMessage(voteMutation.error)}</ErrorNote>
      )}
      <AnimatePresence>
        {votedFor && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="flex items-center gap-2 overflow-hidden rounded-2xl bg-accent-soft px-4 py-3 text-sm font-medium text-accent-text"
          >
            <IconCheck size={16} /> Voto registrado. Ele vale para esta semana e não muda depois de confirmado.
          </motion.p>
        )}
      </AnimatePresence>

      <LayoutGroup>
        <motion.ol variants={list} initial="hidden" animate="show" className="@container flex flex-col gap-2">
          {suggestions.map((s, i) => {
            const pct = total ? s.vote_count / total : 0;
            const leading = i === 0 && s.vote_count > 0;
            const mine = votedFor === s.id;
            return (
              <motion.li
                key={s.id}
                layout
                variants={rise}
                transition={spring}
                className={cn(
                  // Narrow list (phone): votes and the button move to a row below the book.
                  'relative flex flex-wrap items-center gap-x-4 gap-y-3 overflow-hidden rounded-3xl bg-surface p-3 pr-4 @lg:flex-nowrap',
                  'shadow-card',
                  leading && 'bg-accent-soft shadow-pop',
                )}
              >
                <motion.span
                  className="absolute inset-y-0 left-0 w-full origin-left bg-accent/10"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: pct }}
                  transition={{ type: 'spring', stiffness: 70, damping: 18 }}
                  aria-hidden
                />
                <motion.span layout="position" className="relative w-5 text-center text-lg font-bold tabular-nums text-muted">
                  {i + 1}
                </motion.span>
                <motion.span className="relative" whileHover={{ rotate: -5, scale: 1.05 }}>
                  <BookCover title={s.book?.title ?? ''} author={s.book?.author ?? ''} coverUrl={s.book?.cover_url} size="sm" />
                </motion.span>
                <div className="relative min-w-0 flex-1">
                  <p className="truncate font-serif text-lg font-semibold italic leading-tight">{s.book?.title}</p>
                  <p className="truncate text-[13px] text-muted">{s.book?.author}</p>
                  <p className="mt-1.5 line-clamp-2 text-sm">{s.reason}</p>
                  <p className="mt-1 text-[12px] text-muted">
                    sugerido por <UserName id={s.suggested_by} />
                  </p>
                  <AnimatePresence>
                    {confirming === s.id && (
                      <motion.div
                        role="group"
                        aria-label={`Confirmar voto em ${s.book?.title ?? 'este livro'}`}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                        onKeyDown={(e) => e.key === 'Escape' && setConfirming(null)}
                      >
                        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-accent-soft p-2.5 pl-3.5">
                          <p className="mr-auto text-[13px] font-medium text-fg">Votar em {s.book?.title}? O voto não muda depois.</p>
                          <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                            Cancelar
                          </Button>
                          <Button size="sm" variant="accent" autoFocus loading={voteMutation.isPending} onClick={() => onVote(s)}>
                            Confirmar voto
                          </Button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <div className="relative flex w-full items-center justify-between gap-2 pl-9 @lg:w-28 @lg:shrink-0 @lg:flex-col @lg:items-end @lg:justify-start @lg:pl-0">
                  <span className="flex items-baseline gap-1.5 leading-none @lg:block @lg:text-right">
                    <AnimatedNumber value={s.vote_count} className="text-2xl font-bold tabular-nums tracking-tight" />
                    <span className="text-[11px] text-muted @lg:block">{s.vote_count === 1 ? 'voto' : 'votos'}</span>
                  </span>
                  <span className="relative">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {mine ? (
                        <motion.span
                          key="mine"
                          initial={{ scale: 0.6, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={spring}
                          className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full bg-accent px-3 text-[13px] font-semibold text-accent-fg"
                        >
                          <IconCheck size={14} /> Seu voto
                        </motion.span>
                      ) : (
                        <motion.span key="vote" exit={{ scale: 0.6, opacity: 0 }}>
                          <Button
                            size="sm"
                            variant={votedFor ? 'soft' : 'primary'}
                            disabled={!!votedFor}
                            title={votedFor ? 'Você já votou nesta semana' : undefined}
                            loading={voteMutation.isPending && voteMutation.variables === s.id}
                            aria-expanded={confirming === s.id}
                            onClick={() => setConfirming(confirming === s.id ? null : s.id)}
                          >
                            Votar
                          </Button>
                        </motion.span>
                      )}
                    </AnimatePresence>
                    {mine && <Burst fire={fire} />}
                  </span>
                </div>
              </motion.li>
            );
          })}
        </motion.ol>
      </LayoutGroup>
    </div>
  );
}
