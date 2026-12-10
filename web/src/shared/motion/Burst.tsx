import { AnimatePresence, motion } from 'motion/react';

const colors = ['#c6f432', '#ff7a18', '#ff3d77', '#7b5cff', '#14c8a8', '#2a7bff'];

/**
 * Little confetti burst for wins (vote, post). Re-fires every time `fire`
 * changes to a new truthy value. Place inside a `relative` parent.
 */
export function Burst({ fire, count = 12, radius = 46 }: { fire: number; count?: number; radius?: number }) {
  return (
    <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
      <AnimatePresence>
        {fire > 0 &&
          Array.from({ length: count }, (_, i) => {
            const angle = (i / count) * Math.PI * 2 + (fire % 7) * 0.3;
            const r = radius * (0.7 + ((i * 37) % 10) / 20);
            return (
              <motion.span
                key={`${fire}-${i}`}
                className="absolute size-1.5 rounded-full"
                style={{ background: colors[i % colors.length] }}
                initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                animate={{ x: Math.cos(angle) * r, y: Math.sin(angle) * r, scale: [0, 1.4, 0.6], opacity: [1, 1, 0] }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
            );
          })}
      </AnimatePresence>
    </span>
  );
}
