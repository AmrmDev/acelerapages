import type { ReactNode } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'motion/react';
import { cn } from '@/shared/lib/cn';

/**
 * Info card that answers the mouse without pretending to be a button: the
 * cursor stays the arrow. It lifts, tilts a little toward the pointer and a
 * soft light follows the cursor. Icons inside play their hover animation
 * (variants rest/hover). "Reduce motion" turns the movement off.
 */
export function HoverCard({ className, children, tilt = 6 }: { className?: string; children: ReactNode; tilt?: number }) {
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const sx = useSpring(px, { stiffness: 220, damping: 20 });
  const sy = useSpring(py, { stiffness: 220, damping: 20 });
  const rotateY = useTransform(sx, [0, 1], [-tilt, tilt]);
  const rotateX = useTransform(sy, [0, 1], [tilt, -tilt]);
  const lx = useTransform(px, (v) => `${v * 100}%`);
  const ly = useTransform(py, (v) => `${v * 100}%`);
  const light = useMotionTemplate`radial-gradient(180px circle at ${lx} ${ly}, rgb(255 255 255 / 0.22), transparent 70%)`;

  return (
    <motion.div
      initial="rest"
      animate="rest"
      whileHover="hover"
      variants={{ rest: { y: 0, scale: 1 }, hover: { y: -4, scale: 1.02 } }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      style={{ rotateX, rotateY, transformPerspective: 700 }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width);
        py.set((e.clientY - r.top) / r.height);
      }}
      onPointerLeave={() => {
        px.set(0.5);
        py.set(0.5);
      }}
      className={cn('relative overflow-hidden transition-shadow duration-300 hover:shadow-pop', className)}
    >
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: light }}
        variants={{ rest: { opacity: 0 }, hover: { opacity: 1 } }}
      />
      {children}
    </motion.div>
  );
}
