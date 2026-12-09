import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/shared/lib/cn';
import { AnimatedNumber } from '@/shared/motion/AnimatedNumber';
import { rise } from '@/shared/motion/presets';
import { PagesMark } from './PagesMark';
import { HoverCard } from '@/shared/motion/HoverCard';

/** Info card. interactive: responds to the mouse (lift, tilt, light) without becoming clickable. */
export function Card({ className, children, interactive }: { className?: string; children: ReactNode; interactive?: boolean }) {
  if (interactive) return <HoverCard tilt={3} className={cn('rounded-[28px] bg-surface p-5 shadow-card', className)}>{children}</HoverCard>;
  return <div className={cn('rounded-[28px] bg-surface p-5 shadow-card', className)}>{children}</div>;
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Carregando"
      className={cn('inline-block size-5 animate-spin rounded-full border-2 border-muted/40 border-r-transparent', className)}
    />
  );
}

export function EmptyState({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <motion.div variants={rise} initial="hidden" animate="show" className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      {icon && <div className="mb-2 flex size-14 items-center justify-center rounded-full bg-surface-2 text-muted">{icon}</div>}
      <p className="font-semibold">{title}</p>
      {children && <div className="max-w-sm text-sm text-muted">{children}</div>}
    </motion.div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <motion.p
      initial={{ opacity: 0, x: 0 }}
      animate={{ opacity: 1, x: [0, -6, 6, -3, 0] }}
      transition={{ duration: 0.35 }}
      className="rounded-2xl bg-flame-to/10 px-4 py-3 text-sm text-flame-to"
    >
      {children}
    </motion.p>
  );
}

const pillGradients = {
  flame: 'from-[#3b0f74] to-[#7c3aed]',
  violet: 'from-violet-from to-violet-to',
  mint: 'from-mint-from to-mint-to',
  ocean: 'from-ocean-from to-ocean-to',
};

/** Gradient stat pill with a counting number. Hover plays its icon. */
export function StatPill({ tone, value, label, icon, className }: { tone: keyof typeof pillGradients; value: number; label: string; icon: ReactNode; className?: string }) {
  return (
    <motion.div
      variants={rise}
      initial="hidden"
      animate="show"
      whileHover="hover"
      className={cn('flex items-center gap-3 rounded-full bg-gradient-to-r p-1.5 pr-6 text-white', pillGradients[tone], className)}
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white/20">{icon}</span>
      <span className="flex flex-col leading-none">
        <AnimatedNumber value={value} className="text-[26px] font-bold tabular-nums tracking-tight" />
        <span className="mt-1 text-[12px] font-medium text-white/85">{label}</span>
      </span>
    </motion.div>
  );
}

/**
 * Brand mark (the three fanned pages, see PagesMark) + wordmark. The pages
 * deal themselves in on first paint and fan open on hover. The front page
 * is white, so the light theme gives it a soft shadow.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <motion.span initial="intro" animate="rest" whileHover="hover" className={cn('inline-flex items-center gap-2 font-bold tracking-tight', className)}>
      <PagesMark size="1.45em" className="drop-shadow-[0_1px_2px_rgb(16_24_40/0.35)] dark:drop-shadow-none" />
      Pages
    </motion.span>
  );
}
