import { motion } from 'motion/react';
import { cn } from '@/shared/lib/cn';

const SPARK = 'M12 0c.8 6.4 5.6 11.2 12 12-6.4.8-11.2 5.6-12 12-.8-6.4-5.6-11.2-12-12 6.4-.8 11.2-5.6 12-12Z';

/** One four-point sparkle that twinkles. */
export function Spark({ size = 16, className, delay = 0 }: { size?: number; className?: string; delay?: number }) {
  return (
    <motion.svg
      aria-hidden
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={cn('absolute fill-white', className)}
      animate={{ opacity: [0.25, 1, 0.25], scale: [0.8, 1.1, 0.8], rotate: [0, 45, 0] }}
      transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut', delay }}
    >
      <path d={SPARK} />
    </motion.svg>
  );
}

// Fixed positions (no Math.random: same sky on every render).
const SKY: [string, number, number][] = [
  ['left-[6%] top-[12%]', 10, 0],
  ['left-[22%] top-[6%]', 6, 0.6],
  ['left-[38%] top-[18%]', 14, 1.2],
  ['left-[58%] top-[8%]', 8, 0.3],
  ['left-[74%] top-[20%]', 18, 1.8],
  ['left-[90%] top-[10%]', 7, 0.9],
  ['left-[14%] top-[46%]', 7, 2.1],
  ['left-[86%] top-[52%]', 11, 1.5],
  ['left-[30%] top-[78%]', 9, 0.4],
  ['left-[66%] top-[84%]', 13, 2.4],
  ['left-[48%] top-[62%]', 5, 1.1],
  ['left-[4%] top-[82%]', 12, 2.8],
];

/** A sky of twinkling sparkles in three sizes, behind a section. */
export function StarField({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0', className)}>
      {SKY.map(([pos, size, delay]) => (
        <Spark key={pos} size={size} delay={delay} className={pos} />
      ))}
    </div>
  );
}
