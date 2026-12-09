import { useId } from 'react';
import { motion } from 'motion/react';

// One flame silhouette, drawn three times (outer violet, middle orange,
// white-hot core), each flickering on its own rhythm so it never loops
// in sync — that's what makes it read as fire rather than an icon.
const SHAPE =
  'M16 1.5c1.6 5.4 7.6 9 9.6 15.2 2.3 7.2-1.7 15.8-9.6 15.8S4.1 23.9 6.4 16.7c.9-2.7 2.6-4.8 4.2-6.5.3 3 1.6 5 3.6 6-1.3-5.2-.4-10.6 1.8-14.7Z';

const flicker = (d: number, amp: number) => ({
  animate: {
    scaleY: [1, 1 + amp, 1 - amp * 0.6, 1 + amp * 0.7, 1],
    scaleX: [1, 1 - amp * 0.4, 1 + amp * 0.3, 1 - amp * 0.2, 1],
    skewX: [0, -3 * amp * 10, 2 * amp * 10, -1 * amp * 10, 0],
  },
  transition: { duration: d, repeat: Infinity, ease: 'easeInOut' as const },
  style: { transformBox: 'fill-box' as const, originX: 0.5, originY: 1 },
});

const embers = [
  { x: 11, delay: 0, c: '#c084fc' },
  { x: 20, delay: 0.7, c: '#ffb347' },
  { x: 15, delay: 1.3, c: '#e879f9' },
  { x: 23, delay: 1.9, c: '#a855f7' },
  { x: 9, delay: 2.4, c: '#ffd23f' },
];

/**
 * The streak's flame: violet outer fire, orange body, yellow-white core,
 * a soft purple aura and (from 40px up) embers drifting off. Unlit, it's
 * a grey outline. Motion respects "reduce motion" via MotionConfig.
 */
export function Flame({ size = 20, lit = true, className }: { size?: number; lit?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  const big = size >= 40;
  const h = Math.round(size * 1.15);

  if (!lit)
    return (
      <svg viewBox="0 0 32 36" width={size} height={h} className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinejoin="round">
        <path d={SHAPE} />
      </svg>
    );

  return (
    <svg
      viewBox="-4 -10 40 46"
      width={size * 1.25}
      height={h * 1.25}
      className={className}
      aria-hidden
      style={{ overflow: 'visible', margin: `${-size * 0.125}px` }}
    >
      <defs>
        <radialGradient id={`aura${id}`} cx="50%" cy="70%" r="55%">
          <stop offset="0%" stopColor="#a855f7" stopOpacity={0.75} />
          <stop offset="60%" stopColor="#7c3aed" stopOpacity={0.25} />
          <stop offset="100%" stopColor="#7c3aed" stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`outer${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#6d28d9" />
          <stop offset="55%" stopColor="#c026d3" />
          <stop offset="100%" stopColor="#f0abfc" />
        </linearGradient>
        <linearGradient id={`mid${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#ff3d77" />
          <stop offset="50%" stopColor="#ff7a18" />
          <stop offset="100%" stopColor="#ffb347" />
        </linearGradient>
        <linearGradient id={`core${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#fff7e0" />
          <stop offset="100%" stopColor="#ffd23f" />
        </linearGradient>
      </defs>

      <motion.ellipse
        cx="16"
        cy="24"
        rx="17"
        ry="16"
        fill={`url(#aura${id})`}
        animate={{ opacity: [0.55, 0.9, 0.65, 0.85, 0.55], scale: [1, 1.08, 0.98, 1.05, 1] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformBox: 'fill-box', originX: 0.5, originY: 0.5 }}
      />

      {big &&
        embers.map((e) => (
          <motion.circle
            key={e.x}
            cx={e.x}
            cy={22}
            r={0.9}
            fill={e.c}
            initial={{ opacity: 0 }}
            animate={{ y: [0, -26], x: [0, (e.x % 2 ? 1 : -1) * 3], opacity: [0, 1, 0], scale: [1, 1.2, 0.4] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut', delay: e.delay }}
          />
        ))}

      <motion.path d={SHAPE} fill={`url(#outer${id})`} {...flicker(1.7, 0.06)} />
      <g transform="translate(16 32) scale(0.74) translate(-16 -32)">
        <motion.path d={SHAPE} fill={`url(#mid${id})`} {...flicker(1.2, 0.08)} />
      </g>
      <g transform="translate(16 32) scale(0.44) translate(-16 -32)">
        <motion.path d={SHAPE} fill={`url(#core${id})`} {...flicker(0.85, 0.1)} />
      </g>
    </svg>
  );
}
