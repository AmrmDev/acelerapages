import { motion } from 'motion/react';
import { Link } from 'react-router';
import { errorMessage } from '@/shared/api/errors';
import { isoWeek, localWeekday, timeAgo, weekLabel } from '@/shared/lib/time';
import { cn } from '@/shared/lib/cn';
import { RevealText } from '@/shared/motion/RevealText';
import { list, rise } from '@/shared/motion/presets';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Eyebrow,
  IconBook,
  IconCheck,
  IconShield,
  IconSparkles,
  IconUser,
  PagesLoader,
  StatTile,
  StatusDot,
} from '@/shared/ui';
import { BookCover, useBookOfTheWeek, useSuggestions } from '@/modules/books';
import { useRecentPosts } from '@/modules/feed';
import { UserName } from '@/modules/profile';
import { memberActivity, pendingRoutes, weekChecklist, weekStats } from '../model/rules';
import { plural } from '@/shared/lib/plural';

const NEEDS_API = 'A API ainda não tem essa rota. Veja "Depende do backend" no fim da página.';

/**
 * Admin area (role "admin" from GET /me). Everything shown comes from routes
 * that already exist; actions the discovery asks for but the API can't do yet
 * are on screen, unavailable, and say why. No business rule lives here.
 */
export function AdminPage() {
  const suggestions = useSuggestions();
  const posts = useRecentPosts();
  const botw = useBookOfTheWeek();

  if (suggestions.isLoading || posts.isLoading || botw.isLoading) return <PagesLoader size={64} label="Montando o painel…" className="py-24" />;
  const error = suggestions.error ?? posts.error ?? botw.error;

  const stats = weekStats(suggestions.data ?? [], posts.data ?? []);
  const checklist = weekChecklist(suggestions.data ?? [], botw.data);
  const members = memberActivity(posts.data ?? []);
  const book = botw.data?.suggestion?.book;
  const day = localWeekday();

  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Eyebrow>Admin</Eyebrow>
          <StatusDot>
            <b className="font-semibold text-fg">{weekLabel(isoWeek())}</b> · {day === 7 ? 'último dia de votação' : `${7 - day} ${7 - day === 1 ? 'dia' : 'dias'} até domingo`}
          </StatusDot>
        </div>
        <RevealText as="h1" text="**Organize** o clube e veja como a **turma** está **lendo** nesta semana." className="max-w-2xl text-3xl leading-[1.15] tracking-tight sm:text-[2.6rem]" />
      </header>

      {error && <ErrorNote>{errorMessage(error)}</ErrorNote>}

      <section className="grid grid-cols-2 gap-3 2xl:grid-cols-4">
        <StatTile icon={<IconSparkles size={18} />} value={stats.suggestions} label={plural(stats.suggestions, 'sugestão', 'sugestões')} tone="blue" />
        <StatTile icon={<IconCheck size={18} />} value={stats.votes} label={plural(stats.votes, 'voto', 'votos')} tone="mint" />
        <StatTile icon={<IconBook size={18} />} value={stats.postsThisWeek} label={plural(stats.postsThisWeek, 'post na semana', 'posts na semana')} tone="yellow" />
        <StatTile icon={<IconUser size={18} />} value={stats.activeMembers} label={plural(stats.activeMembers, 'pessoa ativa', 'pessoas ativas')} tone="violet" />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card interactive className="flex flex-col gap-4 p-6">
          <h2 className="text-lg font-semibold tracking-tight">Checklist da semana</h2>
          <motion.ul variants={list} initial="hidden" animate="show" className="flex flex-col gap-3">
            {checklist.map((c) => (
              <motion.li key={c.id} variants={rise} className="flex gap-3">
                <span
                  className={cn(
                    'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full',
                    c.done ? 'bg-[#14c8a8] text-[#04241f]' : 'bg-caliper/25 text-fg',
                  )}
                  aria-hidden
                >
                  {c.done ? <IconCheck size={13} /> : '!'}
                </span>
                <div>
                  <p className="font-medium">
                    {c.label} <span className="sr-only">{c.done ? '(feito)' : '(pendente)'}</span>
                  </p>
                  {!c.done && <p className="text-[13px] text-muted">{c.hint}</p>}
                </div>
              </motion.li>
            ))}
          </motion.ul>
        </Card>

        <Card interactive className="flex flex-col gap-4 p-6">
          <h2 className="text-lg font-semibold tracking-tight">Livro da semana</h2>
          {book ? (
            <div className="flex gap-5">
              <BookCover title={book.title} author={book.author} coverUrl={book.cover_url} size="md" />
              <div className="flex min-w-0 flex-col gap-1">
                <p className="font-serif text-2xl font-semibold italic leading-tight">{book.title}</p>
                <p className="text-[14px] text-muted">{book.author}</p>
                <p className="mt-1 text-[13px]">
                  {botw.data?.votes} {botw.data?.votes === 1 ? 'voto' : 'votos'} · PDF: <b>{book.pdf_url ? 'disponível' : 'sem PDF'}</b>
                </p>
                <div className="mt-auto pt-3">
                  <Button size="sm" variant="soft" disabled title={NEEDS_API}>
                    Definir PDF e capa
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState title="Ainda sem livro da semana" icon={<IconBook size={22} />}>
              Ele aparece quando a votação recebe o primeiro voto.
            </EmptyState>
          )}
        </Card>
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted">Votação em andamento</h2>
          <Link to="/livro-da-semana" className="text-[13px] font-medium text-accent-text underline-offset-4 hover:underline">
            Abrir votação
          </Link>
        </div>
        {suggestions.data?.length ? (
          <motion.ol variants={list} initial="hidden" animate="show" className="flex flex-col gap-2">
            {suggestions.data.map((s, i) => (
              <motion.li key={s.id} variants={rise} className="flex items-center gap-4 rounded-3xl bg-surface p-3 pr-5 shadow-card">
                <span className="w-4 text-center text-[13px] font-bold text-muted">{i + 1}</span>
                <BookCover title={s.book?.title ?? ''} author={s.book?.author ?? ''} coverUrl={s.book?.cover_url} size="xs" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif font-semibold italic">{s.book?.title}</p>
                  <p className="truncate text-[12px] text-muted">
                    sugerido por <UserName id={s.suggested_by} /> · {timeAgo(s.created_at)}
                  </p>
                </div>
                <span className="text-sm font-bold tabular-nums">
                  {s.vote_count} <span className="font-normal text-muted">{s.vote_count === 1 ? 'voto' : 'votos'}</span>
                </span>
              </motion.li>
            ))}
          </motion.ol>
        ) : (
          <EmptyState title="Nenhuma sugestão nesta semana" icon={<IconSparkles size={22} />} />
        )}
      </section>

      <div className="flex flex-col gap-10">
        <section className="flex flex-col gap-3">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted">Moderação · posts recentes</h2>
          <motion.ul variants={list} initial="hidden" animate="show" className="flex flex-col gap-2">
            {(posts.data ?? []).slice(0, 8).map((p) => (
              <motion.li key={p.id} variants={rise} className="flex items-center gap-3 rounded-3xl bg-surface p-3 pr-4 shadow-card">
                <Avatar name={p.user_name} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px]">
                    <b className="font-semibold">{p.user_name}</b> {p.type === 'review' ? 'resenhou' : 'está lendo'}{' '}
                    <i className="font-serif">{p.book_title}</i>
                  </p>
                  <p className="truncate text-[12px] text-muted">
                    {timeAgo(p.created_at)}
                    {p.text && ` · ${p.text}`}
                  </p>
                </div>
                <Button size="sm" variant="ghost" disabled title={NEEDS_API}>
                  Remover
                </Button>
              </motion.li>
            ))}
          </motion.ul>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted">Membros ativos</h2>
          <motion.ul variants={list} initial="hidden" animate="show" className="grid gap-2 sm:grid-cols-2">
            {members.slice(0, 8).map((m) => (
              <motion.li key={m.user_id} variants={rise} className="flex items-center gap-3 rounded-3xl bg-surface p-3 pr-4 shadow-card">
                <Avatar name={m.name} size={36} />
                <Link to={`/users/${m.user_id}`} className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{m.name}</p>
                  <p className="text-[12px] text-muted">
                    {m.posts} {m.posts === 1 ? 'post' : 'posts'} · último {timeAgo(m.lastAt)}
                  </p>
                </Link>
                <Button size="sm" variant="ghost" disabled title={NEEDS_API}>
                  Remover
                </Button>
              </motion.li>
            ))}
          </motion.ul>
        </section>
      </div>

      <Card className="flex flex-col gap-4 p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-caliper/25">
            <IconShield size={18} />
          </span>
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Depende do backend</h2>
            <p className="text-[13px] text-muted">Ações do discovery que a API ainda não tem. Os botões acima ficam bloqueados até a rota existir.</p>
          </div>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {pendingRoutes.map((r) => (
            <li key={r.action} className="rounded-2xl bg-surface-2 p-3.5">
              <p className="text-[14px] font-medium">{r.action}</p>
              <p className="font-mono text-[12px] text-muted">{r.route}</p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

/** Shown to members who open /admin. */
export function AdminOnly() {
  return (
    <EmptyState title="Área do admin" icon={<IconShield size={24} />}>
      Só quem organiza o clube vê esta página.{' '}
      <Link to="/" className="font-medium text-fg underline underline-offset-4">
        Voltar ao feed
      </Link>
    </EmptyState>
  );
}
