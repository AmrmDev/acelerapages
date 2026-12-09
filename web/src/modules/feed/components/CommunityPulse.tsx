import { motion } from 'motion/react';
import { localDay } from '@/shared/lib/time';
import { AnimatedNumber } from '@/shared/motion/AnimatedNumber';
import { list, rise } from '@/shared/motion/presets';
import { IconBook, IconBookmark, IconUser, StatTile } from '@/shared/ui';
import { useRecentPosts } from '../hooks/useRecentPosts';

/**
 * "Hoje na comunidade": counts from the latest posts (the API returns up
 * to 100 per call). Days follow America/Sao_Paulo, like the backend.
 */
export function CommunityPulse() {
  const { data: posts } = useRecentPosts('all');
  if (!posts) return null;

  const today = localDay();
  const todays = posts.filter((p) => localDay(new Date(p.created_at)) === today);
  const reviews = todays.filter((p) => p.type === 'review').length;
  const updates = todays.filter((p) => p.type === 'reading').length;
  const people = new Set(todays.map((p) => p.user_id)).size;

  return (
    <section>
      <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.22em] text-muted">Hoje na comunidade</h2>
      <motion.div variants={list} initial="hidden" animate="show" className="grid grid-cols-3 gap-3">
        <motion.div variants={rise}>
          <StatTile icon={<IconBook size={18} />} value={<AnimatedNumber value={updates} />} label={updates === 1 ? 'leitura postada' : 'leituras postadas'} />
        </motion.div>
        <motion.div variants={rise}>
          <StatTile
            icon={<IconBookmark size={18} />}
            value={<AnimatedNumber value={reviews} />}
            label={reviews === 1 ? 'resenha' : 'resenhas'}
            tone="yellow"
          />
        </motion.div>
        <motion.div variants={rise}>
          <StatTile
            icon={<IconUser size={18} />}
            value={<AnimatedNumber value={people} />}
            label={people === 1 ? 'pessoa ativa' : 'pessoas ativas'}
            tone="mint"
          />
        </motion.div>
      </motion.div>
    </section>
  );
}
