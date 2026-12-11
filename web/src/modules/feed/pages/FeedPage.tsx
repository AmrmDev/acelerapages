import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Feather } from 'lucide-react';
import { errorMessage } from '@/shared/api/errors';
import { list } from '@/shared/motion/presets';
import { Button, EmptyState, ErrorNote, PagesLoader, PoweredBy, Tabs } from '@/shared/ui';
import { useMe, useUpdateMe } from '@/modules/profile';
import { WeekBanner } from '@/modules/books';
import { useMyStreak } from '@/modules/streak';
import { RevealText } from '@/shared/motion/RevealText';
import { IconFlame, Sticker, StatusDot } from '@/shared/ui';
import { longDate } from '@/shared/lib/time';
import { CommunityPulse } from '../components/CommunityPulse';
import { useFeed } from '../hooks/useFeed';
import type { FeedFilter } from '../model/types';
import { Composer } from '../components/Composer';
import { PostCard } from '../components/PostCard';
import { ReadingNow } from '../components/ReadingNow';

const filters: { value: FeedFilter; label: string }[] = [
  { value: 'all', label: 'Tudo' },
  { value: 'review', label: 'Resenhas' },
  { value: 'reading', label: 'Lendo' },
];

export function FeedPage() {
  const [filter, setFilter] = useState<FeedFilter>('all');
  const { data: me } = useMe();
  const feed = useFeed(filter);
  const listRef = useRef<HTMLDivElement>(null);
  const [minH, setMinH] = useState(0);
  const meUser = me?.user;
  const updateMe = useUpdateMe();
  const { data: streak } = useMyStreak();
  const first = meUser?.name.split(' ')[0];

  return (
    <div className="flex flex-col gap-8">
      <header>
        <StatusDot className="mb-4">{longDate().replace(/^./, (c) => c.toUpperCase())}</StatusDot>
        {meUser && streak && (
          <RevealText
            as="h1"
            className="max-w-2xl text-3xl leading-[1.18] tracking-tight sm:text-[2.6rem]"
            text={
              streak.current > 0
                ? `Oi, **${first}.** Você está {0} lendo com a turma. Bora ver o que a comunidade está **lendo hoje?**`
                : `Oi, **${first}.** Poste o que está **lendo** e acenda {0} Bora ver o que a comunidade está **lendo hoje?**`
            }
            slots={[
              <Sticker key="s" tone="orange" rotate={-4} icon={<IconFlame size={16} lit />} className="mx-0.5 align-middle text-[0.5em]">
                {streak.current > 0 ? `há ${streak.current} ${streak.current === 1 ? 'dia' : 'dias'}` : 'a sua chama.'}
              </Sticker>,
            ]}
          />
        )}
      </header>

      <Composer name={meUser?.name ?? ''} photo={meUser?.photo_url} />
      <WeekBanner />
      <CommunityPulse />
      <ReadingNow />

      <section>
        <div className="flex items-center justify-between gap-3 pb-3">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted">Feed</h2>
          <Tabs
            value={filter}
            onChange={(f) => {
              // Hold the list's height through the swap: a shorter list must not pull the page up.
              if (listRef.current) setMinH(listRef.current.offsetHeight);
              setFilter(f);
            }}
            items={filters}
          />
        </div>

        {feed.error && <div className="py-5"><ErrorNote>{errorMessage(feed.error)}</ErrorNote></div>}

        <div ref={listRef} style={{ minHeight: minH }} aria-busy={feed.isPlaceholderData || undefined}>
        <AnimatePresence mode="wait">
          <motion.div
            key={feed.isPlaceholderData ? 'stale' : filter}
            data-stale={feed.isPlaceholderData || undefined}
            variants={list}
            initial="hidden"
            animate="show"
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            className="flex flex-col gap-3 transition-opacity data-[stale]:opacity-50"
          >
            {feed.isLoading && <PagesLoader label="Abrindo o feed…" />}
            {feed.data?.length === 0 && (
              <EmptyState title="Nada por aqui ainda" icon={<Feather className="size-6" />}>
                Seja a primeira pessoa a postar.
              </EmptyState>
            )}
            {feed.data?.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                photo={p.user_id === meUser?.id ? meUser?.photo_url : undefined}
                meId={meUser?.id}
                isAdmin={meUser?.role === 'admin'}
                pin={
                  meUser && p.user_id === meUser.id && p.type === 'reading'
                    ? {
                        pinned: meUser.currently_reading_book_id === p.book_id,
                        pending: updateMe.isPending && updateMe.variables?.currently_reading_book_id === p.book_id,
                        onPin: () => updateMe.mutate({ currently_reading_book_id: p.book_id }),
                      }
                    : undefined
                }
              />
            ))}
          </motion.div>
        </AnimatePresence>
        </div>

        {feed.hasNextPage && (
          <div className="flex justify-center py-6">
            <Button variant="soft" onClick={() => feed.fetchNextPage()} loading={feed.isFetchingNextPage}>
              Carregar mais
            </Button>
          </div>
        )}
        {!feed.hasNextPage && !!feed.data?.length && <p className="py-8 text-center text-[13px] text-muted">Você chegou ao fim. 📚</p>}
        {/* Wide screens show it under the right rail; smaller ones, at the end of the feed. */}
        <div className="flex justify-center pb-4 xl:hidden">
          <PoweredBy />
        </div>
      </section>
    </div>
  );
}
