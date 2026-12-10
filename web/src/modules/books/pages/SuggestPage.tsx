import { useEffect, useState, type KeyboardEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'motion/react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { ApiError, errorMessage } from '@/shared/api/errors';
import { localWeekday } from '@/shared/lib/time';
import { Burst } from '@/shared/motion/Burst';
import { RevealText } from '@/shared/motion/RevealText';
import { list, rise } from '@/shared/motion/presets';
import {
  Avatar,
  Button,
  ErrorNote,
  Eyebrow,
  Field,
  Input,
  HoverIcon,
  IconArrowUpRight,
  IconBook,
  IconCheck,
  IconSparkles,
  StatusDot,
  Sticker,
  Timeline,
  LeaveGuard,
} from '@/shared/ui';
import { useMe } from '@/modules/profile';
import { useBookSearch, useSuggestBook, useSuggestions } from '../hooks';
import { suggestSchema, type SuggestValues } from '../model/rules';
import { BookCover } from '../components/BookCover';
import { CoverPreview } from '../components/CoverPreview';
import { BookSuggestions } from '../components/BookSuggestions';
import type { OpenLibraryBook } from '../openLibrary';

/** The value after the person stops typing for `ms`. */
function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
import { plural } from '@/shared/lib/plural';

const norm = (s: string) => s.trim().toLocaleLowerCase('pt-BR');

/**
 * "Sugerir livro" (discovery): title, author and a reason, for the current
 * week. The book preview follows what you type. Warns when the book is already in this
 * week's vote (the API accepts each book once per week).
 */
export function SuggestPage() {
  const navigate = useNavigate();
  const suggest = useSuggestBook();
  const { data: suggestions } = useSuggestions();
  const { data: me } = useMe();
  const [fire, setFire] = useState(0);
  const { register, handleSubmit, watch, formState, setValue } = useForm<SuggestValues>({
    resolver: zodResolver(suggestSchema),
    defaultValues: { title: '', author: '', reason: '' },
  });
  const title = watch('title');
  const author = watch('author');
  const reason = watch('reason');
  const errors = formState.errors;

  // Open Library suggestions under "Título".
  const [olOpen, setOlOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [picked, setPicked] = useState<OpenLibraryBook | null>(null);
  const query = useDebounced(title, 350);
  const search = useBookSearch(olOpen ? query : '');
  const results = search.data ?? [];
  const listOpen = olOpen && title.trim().length >= 3;
  const pick = (b: OpenLibraryBook) => {
    setValue('title', b.title.slice(0, 120), { shouldValidate: true, shouldDirty: true });
    setValue('author', b.author.slice(0, 80), { shouldValidate: true, shouldDirty: true });
    setPicked(b);
    setOlOpen(false);
    setActive(-1);
  };
  const onTitleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!listOpen || results.length === 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const d = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + d + results.length) % results.length);
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault(); // pick, don't submit
      pick(results[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOlOpen(false);
    }
  };
  const titleField = register('title');
  // The real cover shows in the preview only while the form still says what was picked.
  const pickedCover = picked && picked.title.slice(0, 120) === title && picked.author.slice(0, 80) === author ? picked.coverId : undefined;
  const daysLeft = 7 - localWeekday();

  const duplicate =
    title.trim() && author.trim()
      ? suggestions?.find((s) => s.book && norm(s.book.title) === norm(title) && norm(s.book.author) === norm(author))
      : undefined;

  const onSubmit = handleSubmit((v) =>
    suggest.mutate(v, {
      onSuccess: () => {
        setFire((f) => f + 1);
        setTimeout(() => navigate('/livro-da-semana'), 650);
      },
    }),
  );

  const apiError =
    suggest.error instanceof ApiError && suggest.error.isValidation
      ? 'Esse livro já foi sugerido nesta semana. Vote nele na votação.'
      : suggest.error && errorMessage(suggest.error);

  return (
    <div className="flex flex-col gap-14">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Eyebrow>Votação da semana</Eyebrow>
          <StatusDot>
            <b className="font-semibold text-fg">{suggestions?.length ?? 0} {plural(suggestions?.length ?? 0, 'sugestão', 'sugestões')}</b> ·{' '}
            {daysLeft === 0 ? 'último dia' : `${daysLeft} ${daysLeft === 1 ? 'dia' : 'dias'} até domingo`}
          </StatusDot>
        </div>
        <RevealText
          as="h1"
          text="**Sugira** o próximo **livro** do clube e conte **por que** vale a leitura."
          className="max-w-2xl text-3xl leading-[1.15] tracking-tight sm:text-[2.6rem]"
        />
      </header>

      <LeaveGuard
        when={!!(title.trim() || author.trim() || reason?.trim()) && !suggest.isSuccess}
        message="Sua sugestão ainda não foi enviada. Se sair agora, o que você escreveu se perde."
      />
      <form onSubmit={onSubmit} noValidate className="@container">
        <div className="grid items-start gap-10 @xl:grid-cols-[minmax(0,1fr)_15rem]">
          {/* Its own container: title and author sit side by side only when this column is wide enough. */}
          <div className="@container/fields flex flex-col gap-5">
            <div className="grid gap-4 rounded-[28px] bg-surface p-6 shadow-card @md/fields:grid-cols-2">
              <Field label="Título" error={errors.title?.message}>
                <div className="relative">
                  <Input
                    {...titleField}
                    onChange={(e) => {
                      void titleField.onChange(e);
                      setOlOpen(true);
                      setActive(-1);
                    }}
                    onBlur={(e) => {
                      void titleField.onBlur(e);
                      setOlOpen(false);
                    }}
                    onKeyDown={onTitleKey}
                    placeholder="Ex.: O Alienista"
                    autoFocus
                    autoComplete="off"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={listOpen && results.length > 0}
                    aria-controls="ol-books"
                    aria-activedescendant={listOpen && active >= 0 ? `ol-books-${active}` : undefined}
                    aria-invalid={!!errors.title}
                    maxLength={120}
                  />
                  <BookSuggestions
                    id="ol-books"
                    open={listOpen}
                    books={results}
                    loading={search.isFetching}
                    active={active}
                    onPick={pick}
                    onHover={setActive}
                  />
                </div>
              </Field>
              <Field label="Autor" error={errors.author?.message}>
                <Input {...register('author')} placeholder="Ex.: Machado de Assis" aria-invalid={!!errors.author} maxLength={80} />
              </Field>
              <label className="flex flex-col gap-1.5 @md/fields:col-span-2">
                <span className="flex items-baseline justify-between text-[13px] font-medium text-muted">
                  Por que ler esse?
                  <span className="text-[11px] tabular-nums">{reason.length}</span>
                </span>
                <textarea
                  {...register('reason')}
                  placeholder="Curto, clássico e rende debate…"
                  aria-invalid={!!errors.reason}
                  className="min-h-28 w-full resize-none rounded-2xl bg-surface-2 p-4 text-[15px] leading-relaxed outline-none ring-accent transition placeholder:text-muted/60 focus:ring-2 aria-invalid:ring-2 aria-invalid:ring-flame-to [field-sizing:content]"
                />
                {errors.reason && <span className="text-[13px] text-flame-to">{errors.reason.message}</span>}
              </label>
            </div>

            <AnimatePresence>
              {duplicate && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <div className="flex items-center gap-3 rounded-2xl bg-caliper/20 p-3 text-sm shadow-card">
                    <BookCover title={duplicate.book!.title} author={duplicate.book!.author} size="xs" />
                    <p className="flex-1">
                      <b>Já está na votação</b> com {duplicate.vote_count} {duplicate.vote_count === 1 ? 'voto' : 'votos'}.
                    </p>
                    <Link to="/livro-da-semana" className="shrink-0 font-semibold underline underline-offset-4">
                      Votar nele
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {apiError && <ErrorNote>{apiError}</ErrorNote>}

            <div className="flex flex-wrap items-center gap-4">
              <span className="relative">
                <Button type="submit" variant="accent" size="lg" loading={suggest.isPending}>
                  <IconSparkles size={17} /> Enviar sugestão
                </Button>
                <Burst fire={fire} radius={70} count={16} />
              </span>
              <span className="flex items-center gap-2 text-[13px] text-muted">
                {me && <Avatar name={me.user.name} src={me.user.photo_url} size={20} />}
                Entra na votação desta semana.
              </span>
            </div>

            <Timeline
              className="mt-4"
              items={[
                { icon: <IconSparkles size={16} />, eyebrow: 'Agora', title: 'Você sugere', text: 'Título, autor e um motivo curto.' },
                {
                  icon: <IconCheck size={16} />,
                  eyebrow: daysLeft === 0 ? 'Hoje' : `Até domingo · ${daysLeft} ${daysLeft === 1 ? 'dia' : 'dias'}`,
                  title: 'A turma vota',
                  text: 'Um voto por pessoa, que não muda depois de confirmado.',
                },
                { icon: <IconBook size={16} />, eyebrow: 'Resultado', title: 'O mais votado vira o livro da semana', highlight: true },
              ]}
            />
          </div>

          {/* live preview, stays in view while you type */}
          <div className="flex flex-col items-center gap-3 @xl:sticky @xl:top-8">
            <Eyebrow>Prévia</Eyebrow>
            <div className="relative">
              <CoverPreview title={title} author={author} coverId={pickedCover} />
              <Sticker tone="yellow" rotate={-8} delay={0.5} icon={<IconCheck size={14} />} className="absolute -bottom-3 -left-6 z-10">
                1 voto por pessoa
              </Sticker>
              <Sticker tone="pink" rotate={6} delay={0.6} className="absolute -right-6 bottom-10 z-10">
                1× por semana
              </Sticker>
            </div>
          </div>
        </div>
      </form>

      {!!suggestions?.length && (
        <section>
          <div className="mb-5 flex items-end justify-between gap-3">
            <div>
              <Eyebrow>Já na votação</Eyebrow>
              <h2 className="mt-1 text-2xl font-bold tracking-tight">Talvez já esteja aqui.</h2>
            </div>
            <HoverIcon>
              <Link to="/livro-da-semana" className="inline-flex items-center gap-1 text-[13px] font-medium text-muted hover:text-fg">
                Ir para a votação <IconArrowUpRight size={14} />
              </Link>
            </HoverIcon>
          </div>
          <motion.ul variants={list} initial="hidden" whileInView="show" viewport={{ once: true }} className="flex gap-5 overflow-x-auto pb-2 pt-3 [scrollbar-width:none]">
            {suggestions.map((s, i) => (
              <motion.li key={s.id} variants={rise} className="shrink-0">
                <Link to="/livro-da-semana" className="group flex w-28 flex-col gap-2">
                  <motion.span whileHover={{ y: -8, rotate: 0 }} style={{ rotate: i % 2 ? 2 : -2 }} className="block">
                    <BookCover title={s.book?.title ?? ''} author={s.book?.author ?? ''} coverUrl={s.book?.cover_url} size="md" />
                  </motion.span>
                  <span className="truncate font-serif text-[13px] font-semibold italic">{s.book?.title}</span>
                  <span className="-mt-1.5 text-[12px] text-muted">
                    {s.vote_count} {s.vote_count === 1 ? 'voto' : 'votos'}
                  </span>
                </Link>
              </motion.li>
            ))}
          </motion.ul>
        </section>
      )}
    </div>
  );
}
