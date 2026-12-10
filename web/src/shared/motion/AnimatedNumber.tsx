import { useEffect } from 'react';
import { motion, useSpring, useTransform } from 'motion/react';

/** Counts up/down to `value` with a spring (streaks, votes, stats). */
export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const mv = useSpring(0, { stiffness: 90, damping: 20 });
  const text = useTransform(mv, (v) => Math.round(v).toLocaleString('pt-BR'));
  useEffect(() => {
    mv.set(value);
  }, [mv, value]);
  return <motion.span className={className}>{text}</motion.span>;
}
