import { useId } from 'react';
import { motion, type TargetAndTransition, type Transition, type Variants } from 'motion/react';
import { cn } from '@/shared/lib/cn';

// Geometry from public/pages-icon.svg (viewBox 145 140 970 970), shifted to
// 0 0 970 970 so transform origins are plain numbers. Every sheet turns on
// the spine at the lower-left corner, like a book being riffled.
const BACK =
  'M291 526C301 498 340 463 397 423L759 210C826 169 895 194 895 287L895 315C957 298 1020 348 1020 420L1020 690C1020 762 977 799 904 826L668 911C568 938 414 756 291 526Z';
const MIDDLE =
  'M291 527C342 479 430 451 528 412L733 341C833 308 914 352 914 451L914 692C914 777 872 834 793 857L607 913C508 938 377 744 291 527Z';
const FRONT =
  'M306 515L662 452C745 435 807 486 807 566L807 775C807 856 774 899 690 917L483 952C416 964 384 982 352 1011C331 1029 315 1058 286 1055C255 1053 237 1021 237 977L237 625C237 573 250 542 306 515Z';

const SPINE = { originX: '115px', originY: '860px' } as const; // (260,1000) in source space

type Mode = 'hover' | 'loading' | 'static';

// rest/hover are driven by an ancestor (Logo); "intro" plays once on mount.
const sheet = (i: number): Variants => ({
  intro: { rotate: 10 - i * 4, opacity: 0, y: 30 },
  rest: { rotate: 0, opacity: 1, y: 0, transition: { type: 'spring', stiffness: 220, damping: 16, delay: 0.08 * i } },
  hover: { rotate: [-9, -5, 3][i], y: [-6, -3, 0][i], transition: { type: 'spring', stiffness: 300, damping: 14 } },
});

// Riffle: back, middle, then front lift and fall back, over and over.
const riffle = (i: number): { animate: TargetAndTransition; transition: Transition } => ({
  animate: { rotate: [0, -16, 0], y: [0, -18, 0], scaleX: [1, 0.92, 1] },
  transition: { duration: 1.1, repeat: Infinity, repeatDelay: 0.35, ease: [0.45, 0, 0.25, 1], delay: i * 0.16 },
});

/**
 * The Pages mark, vector and alive: fans open on hover (via the parent's
 * rest/hover), deals itself in on first paint, and riffles while loading.
 */
export function PagesMark({ size, mode = 'hover', className }: { size?: number | string; mode?: Mode; className?: string }) {
  const id = useId().replace(/:/g, '');
  const paths = [BACK, MIDDLE, FRONT];
  const fills = [`url(#pk${id})`, `url(#pu${id})`, `url(#wh${id})`];

  return (
    <svg viewBox="-40 -60 1050 1050" width={size} height={size} className={cn('overflow-visible', className)} aria-hidden>
      <defs>
        <linearGradient id={`pk${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FD36AB" />
          <stop offset="1" stopColor="#F62EA9" />
        </linearGradient>
        <linearGradient id={`pu${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7735FF" />
          <stop offset="1" stopColor="#5B4BFB" />
        </linearGradient>
        <linearGradient id={`wh${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#F6F4FF" />
        </linearGradient>
      </defs>
      <g transform="translate(-145 -140)">
        {paths.map((d, i) =>
          mode === 'loading' ? (
            <motion.path key={i} d={d} fill={fills[i]} style={SPINE} {...riffle(i)} />
          ) : mode === 'static' ? (
            <path key={i} d={d} fill={fills[i]} />
          ) : (
            <motion.path key={i} d={d} fill={fills[i]} style={SPINE} variants={sheet(i)} />
          ),
        )}
      </g>
    </svg>
  );
}

/**
 * Loading state for screens that really wait on the API (first load of a
 * page, the login handshake). Announced to screen readers; the label stays
 * visible so the wait has a reason.
 */
export function PagesLoader({ label = 'Carregando…', size = 56, className }: { label?: string; size?: number; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn('flex flex-col items-center justify-center gap-4 py-12', className)}>
      <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }}>
        <PagesMark size={size} mode="loading" className="drop-shadow-[0_2px_6px_rgb(16_24_40/0.3)] dark:drop-shadow-none" />
      </motion.div>
      <motion.p
        className="text-[14px] text-muted"
        animate={{ opacity: [0.55, 1, 0.55] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
      >
        {label}
      </motion.p>
    </div>
  );
}
