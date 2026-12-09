import { motion } from 'motion/react';
import { Link } from 'react-router';
import { list, rise } from '@/shared/motion/presets';
import { Avatar, softToneFor } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { useFeed } from '../hooks/useFeed';

const MAX = 6;

/**
 * "Lendo agora": the latest reading update of each member, as a grid that
 * always fits — no clipped card at the edge. Extra readers become "+N".
 */
export function ReadingNow({ meId, mePhoto }: { meId?: string; mePhoto?: string }) {
  const { data: posts } = useFeed('reading');
  const seen = new Set<string>();
  const readers = (posts ?? []).filter((p) => !seen.has(p.user_id) && seen.add(p.user_id));
  if (!readers.length) return null;
  const shown = readers.slice(0, MAX);
  const rest = readers.length - shown.length;

  return (
    <section>
      <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.22em] text-muted">Lendo agora</h2>
      <motion.ul variants={list} initial="hidden" animate="show" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {shown.map((p) => (
          <motion.li key={p.id} variants={rise} className="min-w-0">
            <Link to={`/users/${p.user_id}`} className="block">
              <motion.span
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                className={cn('flex items-center gap-2.5 rounded-2xl p-2 pr-3 shadow-card transition-shadow hover:shadow-pop', softToneFor(p.user_id))}
              >
                <Avatar name={p.user_name} src={p.user_id === meId ? mePhoto : undefined} size={36} />
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate text-[13px] font-semibold">{p.user_name.split(' ')[0]}</span>
                  <span className="truncate font-serif text-[12px] italic text-fg/75">{p.book_title}</span>
                </span>
              </motion.span>
            </Link>
          </motion.li>
        ))}
        {rest > 0 && (
          <motion.li variants={rise} className="flex items-center justify-center rounded-2xl bg-surface p-2 text-[13px] font-medium text-fg/75 shadow-card">
            +{rest} lendo
          </motion.li>
        )}
      </motion.ul>
    </section>
  );
}
