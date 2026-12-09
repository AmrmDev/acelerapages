import { motion } from 'motion/react';
import { cn } from '@/shared/lib/cn';

// Playful decorative shapes (flower, star, asterisk, burst) that drift and spin.
const paths = {
  flower:
    'M50 8c9 0 14 10 14 20 8-6 19-8 25 0s1 19-8 22c9 3 14 14 8 22s-17 6-25 0c0 10-5 20-14 20s-14-10-14-20c-8 6-19 8-25 0s-1-19 8-22c-9-3-14-14-8-22s17-6 25 0c0-10 5-20 14-20Z',
  star: 'M50 4c4 26 20 42 46 46-26 4-42 20-46 46-4-26-20-42-46-46 26-4 42-20 46-46Z',
  asterisk: 'M44 4h12l-2 34 29-18 6 10-30 16 30 16-6 10-29-18 2 34H44l2-34-29 18-6-10 30-16-30-16 6-10 29 18Z',
  burst:
    'M50 2l8 14 15-7 1 16 16 1-7 15 14 8-14 8 7 15-16 1-1 16-15-7-8 14-8-14-15 7-1-16-16-1 7-15-14-8 14-8-7-15 16-1 1-16 15 7Z',
};

export function Shape({
  kind,
  color,
  size = 56,
  className,
  delay = 0,
}: {
  kind: keyof typeof paths;
  color: string;
  size?: number;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.svg
      aria-hidden
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={cn('pointer-events-none absolute', className)}
      initial={{ scale: 0, rotate: -90 }}
      whileInView={{ scale: 1, rotate: 0 }}
      viewport={{ once: true }}
      transition={{ type: 'spring', stiffness: 120, damping: 12, delay }}
    >
      <motion.path
        d={paths[kind]}
        fill={color}
        animate={{ rotate: 360, y: [0, -6, 0] }}
        transition={{ rotate: { duration: 30, repeat: Infinity, ease: 'linear' }, y: { duration: 5, repeat: Infinity, ease: 'easeInOut' } }}
        style={{ transformOrigin: '50px 50px' }}
      />
    </motion.svg>
  );
}
