import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'motion/react';
import { Controller, useForm } from 'react-hook-form';
import { X } from 'lucide-react';
import { errorMessage } from '@/shared/api/errors';
import { cn } from '@/shared/lib/cn';
import { Burst } from '@/shared/motion/Burst';
import { ease, spring } from '@/shared/motion/presets';
import { Link } from 'react-router';
import { BookSuggestions, useBookAutocomplete } from '@/modules/books';
import { Avatar, Button, ErrorNote, Field, IconBook, IconSend, IconSparkles, IconStar, Input, LeaveGuard, Tabs, Textarea } from '@/shared/ui';
import { useCreatePost } from '../hooks/useCreatePost';
import { postFormSchema, type PostFormValues } from '../model/rules';
import type { PostType } from '../model/types';
import { RatingStars } from './RatingStars';

const empty: PostFormValues = { type: 'reading', title: '', author: '', text: '', rating: undefined, page: undefined, chapter: '' };
const toNumber = (v: unknown) => (v === '' || v === null || v === undefined ? undefined : Number(v));

/**
 * "Postar" from the discovery: reading update (page or chapter) or review
 * (rating 1..5). The pill morphs into the form. The book goes as title +
 * author — the API finds it or creates it. The author comes from the picked
 * search result; its field only shows when the search can't provide one.
 */
export function Composer({ name, photo }: { name: string; photo?: string }) {
  const [open, setOpen] = useState(false);
  const [fire, setFire] = useState(0);
  const create = useCreatePost();
  const { register, control, handleSubmit, watch, setValue, reset, formState } = useForm<PostFormValues>({
    resolver: zodResolver(postFormSchema),
    defaultValues: empty,
  });
  const type = watch('type');
  const [wTitle, wAuthor, wContent] = watch(['title', 'author', 'text']);
  const hasDraft = !!(wTitle?.trim() || wAuthor?.trim() || wContent?.trim());
  const errors = formState.errors;
  const [pickedAuthor, setPickedAuthor] = useState<string | null>(null);
  const [askAuthor, setAskAuthor] = useState(false);
  const books = useBookAutocomplete('composer-books', wTitle, (b) => {
    const author = b.author.slice(0, 80);
    setValue('title', b.title.slice(0, 120), { shouldValidate: formState.isSubmitted });
    setValue('author', author, { shouldValidate: formState.isSubmitted });
    setPickedAuthor(author);
    setAskAuthor(!author);
  });
  if (books.notFound && !askAuthor) setAskAuthor(true);
  const showAuthor = !pickedAuthor && (askAuthor || !!wAuthor || !!errors.author);
  const titleField = register('title');

  const openAs = (t: PostType) => {
    setValue('type', t);
    setOpen(true);
  };

  const onSubmit = handleSubmit((v) =>
    create.mutate(v, {
      onSuccess: () => {
        setFire((f) => f + 1);
        reset(empty);
        setPickedAuthor(null);
        setAskAuthor(false);
        setOpen(false);
      },
    }),
  );

  return (
    <motion.div layout transition={spring} className={cn('relative rounded-[28px] bg-surface shadow-card', !open && 'overflow-hidden')} style={{ borderRadius: 28 }}>
      <LeaveGuard when={hasDraft} message="Seu post ainda não foi publicado. Se sair agora, o rascunho se perde." />
      <AnimatePresence mode="popLayout" initial={false}>
        {!open ? (
          <motion.div key="pill" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button type="button" onClick={() => setOpen(true)} className="relative flex w-full items-center gap-3 p-2.5 pr-3 text-left">
              <Avatar name={name} src={photo} size={38} />
              <span className="flex-1 text-[15px] text-muted">{hasDraft ? 'Continuar rascunho…' : 'O que você está lendo?'}</span>
              <span className="rounded-full bg-accent px-4 py-2 text-[13px] font-semibold text-accent-fg">Postar</span>
              <Burst fire={fire} />
            </button>
            <div className="flex flex-wrap gap-1.5 bg-surface-2/50 px-3 py-2.5">
              {[
                { label: 'Lendo agora', icon: <IconBook size={15} />, onClick: () => openAs('reading') },
                { label: 'Resenha', icon: <IconStar on size={15} />, onClick: () => openAs('review') },
              ].map((a) => (
                <motion.button
                  key={a.label}
                  type="button"
                  onClick={a.onClick}
                  initial="rest"
                  animate="rest"
                  whileHover="hover"
                  whileTap={{ scale: 0.95 }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg"
                >
                  {a.icon} {a.label}
                </motion.button>
              ))}
              <Link to="/sugerir" className="ml-auto">
                <motion.span
                  initial="rest"
                  animate="rest"
                  whileHover="hover"
                  className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg"
                >
                  <IconSparkles size={15} /> Sugerir livro
                </motion.span>
              </Link>
            </div>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            onSubmit={onSubmit}
            noValidate
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease, delay: 0.05 } }}
            exit={{ opacity: 0 }}
            className="flex flex-col gap-4 p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <Tabs<PostType>
                value={type}
                onChange={(t) => setValue('type', t, { shouldValidate: formState.isSubmitted })}
                items={[
                  { value: 'reading', label: 'Lendo agora' },
                  { value: 'review', label: 'Resenha' },
                ]}
              />
              <motion.button
                type="button"
                onClick={() => setOpen(false)}
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.85 }}
                className="rounded-full p-2 text-muted hover:bg-surface-2 hover:text-fg"
                aria-label="Fechar"
              >
                <X className="size-4" />
              </motion.button>
            </div>

            <div className="flex flex-col gap-3">
              <Field error={errors.title?.message}>
                <div className="relative">
                  <Input
                    {...titleField}
                    {...books.inputProps}
                    onChange={(e) => {
                      void titleField.onChange(e);
                      if (pickedAuthor !== null) {
                        setValue('author', '');
                        setPickedAuthor(null);
                      }
                      books.onType();
                    }}
                    onBlur={(e) => {
                      void titleField.onBlur(e);
                      books.close();
                    }}
                    placeholder="Livro"
                    aria-label="Livro"
                    autoFocus
                    aria-invalid={!!errors.title}
                    maxLength={120}
                  />
                  <BookSuggestions {...books.listProps} />
                </div>
                {pickedAuthor && <span className="truncate px-1 text-[13px] text-muted">de {pickedAuthor}</span>}
              </Field>
              {showAuthor && (
                <Field error={errors.author?.message}>
                  <Input placeholder="Autor" {...register('author')} aria-invalid={!!errors.author} maxLength={80} />
                </Field>
              )}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={type} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.18 }}>
                {type === 'review' ? (
                  <Field label="Sua nota" error={errors.rating?.message}>
                    <Controller control={control} name="rating" render={({ field }) => <RatingStars value={field.value} onChange={field.onChange} size={28} />} />
                  </Field>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <Field error={errors.page?.message}>
                      <Input type="number" min={1} inputMode="numeric" placeholder="Página" {...register('page', { setValueAs: toNumber })} aria-invalid={!!errors.page} />
                    </Field>
                    <Field>
                      <Input placeholder="ou capítulo" {...register('chapter')} />
                    </Field>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            <Field error={errors.text?.message}>
              <Textarea
                placeholder={type === 'review' ? 'O que você achou?' : 'Um comentário rápido sobre onde você está…'}
                {...register('text')}
                aria-invalid={!!errors.text}
              />
            </Field>

            {create.error && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}

            <div className="flex items-center justify-between gap-3">
              <p className="text-[12px] text-muted">Postar conta para a sua sequência.</p>
              <Button type="submit" variant="accent" loading={create.isPending}>
                <IconSend size={16} /> Publicar
              </Button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
