import { motion } from 'motion/react';
import { AnimatedNumber } from '@/shared/motion/AnimatedNumber';
import { IconFlame } from '@/shared/ui';
import { useUserProfile } from '../hooks';

/**
 * Discovery: "chama + número de dias no perfil e no feed". The feed only
 * carries the author's id, so the streak comes from GET /users/:id —
 * one request per member, cached by React Query. Hidden at 0.
 */
export function AuthorStreak({ userId }: { userId: string }) {
  const { data } = useUserProfile(userId);
  const days = data?.current_streak ?? 0;
  if (!days) return null;
  return (
    <motion.span
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="inline-flex items-center gap-0.5 align-middle text-[12px] font-semibold tabular-nums text-flame-from"
      title={`${days} ${days === 1 ? 'dia seguido' : 'dias seguidos'} lendo`}
    >
      <IconFlame size={13} />
      <AnimatedNumber value={days} />
    </motion.span>
  );
}
