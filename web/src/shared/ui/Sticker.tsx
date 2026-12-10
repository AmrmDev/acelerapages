import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/shared/lib/cn';

const tones = {
  blue: 'bg-[#1d6ae5] text-white shadow-[#1d6ae5]/30',
  sky: 'bg-[#5ac8fa] text-[#04283a] shadow-[#5ac8fa]/25',
  yellow: 'bg-caliper text-[#2a2100] shadow-caliper/25',
  green: 'bg-[#30d158] text-[#032a10] shadow-[#30d158]/25',
  orange: 'bg-[#ff9500] text-[#2e1600] shadow-[#ff9500]/25',
  pink: 'bg-[#e0244a] text-white shadow-[#e0244a]/30',
  violet: 'bg-[#5e5ce6] text-white shadow-[#5e5ce6]/30',
  ink: 'bg-[#2a2a30] text-white shadow-black/50',
} as const;

export type StickerTone = keyof typeof tones;

/**
 * Colourful tilted label. Static: it pops in and reacts to hover, nothing more.
 * Decorative: the information it carries is always also said in text.
 */
export function Sticker({
  tone = 'blue',
  rotate = 0,
  icon,
  delay = 0,
  className,
  children,
}: {
  tone?: StickerTone;
  rotate?: number;
  icon?: ReactNode;
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.4, rotate: rotate * 3 }}
      animate={{ opacity: 1, scale: 1, rotate, transition: { type: 'spring', stiffness: 260, damping: 14, delay } }}
      whileHover={{ scale: 1.08, rotate: rotate * -0.6 }}
      className={cn(
        'inline-flex select-none items-center gap-1.5 whitespace-nowrap rounded-[11px] px-3 py-1.5 text-[13px] font-bold shadow-lg',
        tones[tone],
        className,
      )}
    >
      {icon}
      {children}
    </motion.span>
  );
}

/** Small spaced-out caps label above a section ("VOTAÇÃO DA SEMANA"). */
export function Eyebrow({ className, children }: { className?: string; children: ReactNode }) {
  return <p className={cn('text-[11px] font-medium uppercase tracking-[0.22em] text-muted', className)}>{children}</p>;
}

/** Pulsing status dot + sentence: "● 4 sugestões nesta semana". */
export function StatusDot({ className, children, tone = 'bg-[#30d158]' }: { className?: string; children: ReactNode; tone?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-[13px] text-muted', className)}>
      <span className="relative flex size-2">
        <span className={cn('absolute inset-0 animate-ping rounded-full opacity-60', tone)} />
        <span className={cn('relative size-2 rounded-full', tone)} />
      </span>
      <span>{children}</span>
    </span>
  );
}
