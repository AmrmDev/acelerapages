import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/shared/lib/cn';

export type TimelineItem = { icon: ReactNode; eyebrow?: ReactNode; title: ReactNode; text?: ReactNode; highlight?: boolean };

/** Vertical path with icon squares, revealed as it scrolls into view. */
export function Timeline({ items, className }: { items: TimelineItem[]; className?: string }) {
  return (
    <ol className={cn('relative flex flex-col gap-7', className)}>
      <span className="absolute bottom-4 left-[17px] top-4 w-px bg-line" aria-hidden />
      {items.map((it, i) => (
        <motion.li
          key={i}
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.6 }}
          transition={{ duration: 0.45, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex gap-4"
        >
          <motion.span
            initial="rest"
            whileHover="hover"
            className={cn(
              'relative z-10 flex size-9 shrink-0 items-center justify-center rounded-xl',
              it.highlight ? 'bg-caliper text-[#2a2100] shadow-lg shadow-caliper/30' : 'bg-surface-2 text-fg shadow-card',
            )}
          >
            {it.icon}
          </motion.span>
          <div className="min-w-0 pt-0.5">
            {it.eyebrow && <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">{it.eyebrow}</p>}
            <p className="font-semibold tracking-tight">{it.title}</p>
            {it.text && <p className="mt-1 text-[13px] leading-relaxed text-muted">{it.text}</p>}
          </div>
        </motion.li>
      ))}
    </ol>
  );
}
