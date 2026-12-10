import type { ReactNode } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';

/** 3D tilt that follows the pointer (book covers in the spotlight). */
export function Tilt({ children, max = 12, className }: { children: ReactNode; max?: number; className?: string }) {
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rx = useSpring(useTransform(py, [0, 1], [max, -max]), { stiffness: 200, damping: 18 });
  const ry = useSpring(useTransform(px, [0, 1], [-max, max]), { stiffness: 200, damping: 18 });
  const glareX = useTransform(px, [0, 1], ['0%', '100%']);

  return (
    <motion.div
      className={className}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width);
        py.set((e.clientY - r.top) / r.height);
      }}
      onPointerLeave={() => {
        px.set(0.5);
        py.set(0.5);
      }}
      whileHover={{ scale: 1.03 }}
    >
      <div className="group relative">
        {children}
        <motion.span
          className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 mix-blend-overlay transition-opacity duration-300 group-hover:opacity-100"
          style={{
            background: 'radial-gradient(circle at var(--gx) 30%, rgba(255,255,255,.55), transparent 55%)',
            ['--gx' as string]: glareX,
          }}
        />
      </div>
    </motion.div>
  );
}
