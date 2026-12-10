import { cn } from '@/shared/lib/cn';
import { AnimatedNumber } from '@/shared/motion/AnimatedNumber';
import { IconFlame } from '@/shared/ui';
import { useMyStreak } from '../hooks';
import { plural } from '@/shared/lib/plural';

/** Compact flame + days chip. The flame flickers while the streak is alive. */
export function StreakChip({ days, className }: { days: number; className?: string }) {
  const lit = days > 0;
  return (
    <span
      className={cn(
        'inline-flex h-8 items-center gap-1 rounded-full pl-2 pr-3 text-[13px] font-semibold tabular-nums',
        lit ? 'bg-gradient-to-r from-[#3b0f74] to-[#6d28d9] text-white shadow-card' : 'bg-surface-2 text-muted',
        className,
      )}
      title={lit ? `${days} ${plural(days, 'dia seguido', 'dias seguidos')} lendo` : 'Sem sequência ativa'}
    >
      <IconFlame lit={lit} size={16} />
      <AnimatedNumber value={days} />
    </span>
  );
}

/** The signed-in user's streak, from GET /streak/me. */
export function MyStreakChip({ className }: { className?: string }) {
  const { data } = useMyStreak();
  return <StreakChip days={data?.current ?? 0} className={className} />;
}
