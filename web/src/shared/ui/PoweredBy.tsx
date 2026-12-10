import { motion } from 'motion/react';
import { cn } from '@/shared/lib/cn';

/**
 * "Powered by AceleraDev": the Pages is a project of the AceleraDev
 * community. `tone="dark"` on the always-dark landing; `auto` follows the
 * app theme. The logo spins on hover.
 */
export function PoweredBy({ tone = 'auto', className }: { tone?: 'auto' | 'dark'; className?: string }) {
  return (
    <motion.span
      whileHover="hover"
      initial="rest"
      animate="rest"
      variants={{ rest: { y: 0 }, hover: { y: -2 } }}
      className={cn(
        'inline-flex items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-4 text-[14px]',
        tone === 'dark' ? 'bg-[#202026] text-white/70 shadow-[0_10px_24px_-12px_rgb(0_0_0/0.8)]' : 'bg-surface text-muted shadow-card',
        className,
      )}
    >
      <motion.img
        src="/aceleradev.svg"
        alt=""
        aria-hidden
        draggable={false}
        className="size-8 rounded-full"
        variants={{ rest: { rotate: 0 }, hover: { rotate: 360 } }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
      <span>
        Powered by <b className={cn('font-semibold', tone === 'dark' ? 'text-white' : 'text-fg')}>AceleraDev</b>
      </span>
    </motion.span>
  );
}
