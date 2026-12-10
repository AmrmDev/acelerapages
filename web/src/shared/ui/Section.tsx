import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { motion } from 'motion/react';
import { cn } from '@/shared/lib/cn';
import { HoverCard } from '@/shared/motion/HoverCard';
import { HoverIcon, IconArrowUpRight } from './icons';
import { solidTones, type SolidTone } from './tones';

/** Section title with an optional "see more" link on the right. */
export function SectionHeader({ title, hint, to, action, className }: { title: string; hint?: string; to?: string; action?: string; className?: string }) {
  return (
    <div className={cn('mb-3 flex items-end justify-between gap-3', className)}>
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {hint && <p className="text-[13px] text-muted">{hint}</p>}
      </div>
      {to && (
        <HoverIcon>
          <Link to={to} className="inline-flex items-center gap-1 text-[13px] font-medium text-muted transition-colors hover:text-fg">
            {action ?? 'Ver tudo'} <IconArrowUpRight size={14} />
          </Link>
        </HoverIcon>
      )}
    </div>
  );
}

/** Coloured stat tile: icon bubble, big number, label (contrast in tones.ts). */
export function StatTile({ icon, value, label, tone = 'blue' }: { icon: ReactNode; value: ReactNode; label: string; tone?: SolidTone }) {
  return (
    <HoverCard className={cn('flex items-center gap-3 rounded-3xl p-3.5 shadow-card', solidTones[tone])}>
      <motion.span
        variants={{ rest: { rotate: 0, scale: 1 }, hover: { rotate: [0, -12, 10, 0], scale: 1.12 } }}
        transition={{ duration: 0.5 }}
        className="relative flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white/20"
      >
        {icon}
      </motion.span>
      <span className="relative flex min-w-0 flex-col leading-tight">
        <span className="text-xl font-bold tabular-nums tracking-tight">{value}</span>
        <span className="truncate text-[12px] font-medium">{label}</span>
      </span>
    </HoverCard>
  );
}
