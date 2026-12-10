import { Flame } from './Flame';
/**
 * Animated icons. Geometry adapted from Lucide (ISC license).
 *
 * Each icon reacts to its nearest motion ancestor's state through variants:
 * wrap the trigger in <HoverIcon> (or any motion element with
 * initial="rest" whileHover="hover") and the icon plays on hover. Icons with
 * a life of their own (flame, check) animate by themselves.
 */
import type { ReactNode, SVGProps } from 'react';
import { motion, type Variants } from 'motion/react';
import { cn } from '@/shared/lib/cn';
import { bouncy } from '@/shared/motion/presets';

type IconProps = { className?: string; size?: number };

function Svg({ className, size = 20, children, ...rest }: IconProps & { children: ReactNode } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('shrink-0 overflow-visible', className)}
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Motion wrapper that drives hover variants for the icons inside it. */
export function HoverIcon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.span className={cn('contents', className)} initial="rest" animate="rest" whileHover="hover" whileTap="hover">
      {children}
    </motion.span>
  );
}

const t = { duration: 0.45, ease: [0.22, 1, 0.36, 1] } as const;

export function IconHome(p: IconProps) {
  const roof: Variants = { rest: { y: 0 }, hover: { y: [0, -2.5, 0], transition: t } };
  const door: Variants = { rest: { scaleY: 1 }, hover: { scaleY: [1, 0.4, 1], transition: t } };
  return (
    <Svg {...p}>
      <motion.path d="M3 10.5 12 3l9 7.5" variants={roof} />
      <path d="M5 9.5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9.5" />
      <motion.path d="M10 21v-6h4v6" variants={door} style={{ originY: 1 }} />
    </Svg>
  );
}

/** Admin area. The check draws itself on hover. */
export function IconShield(p: IconProps) {
  const tick: Variants = { rest: { pathLength: 1 }, hover: { pathLength: [0, 1], transition: t } };
  return (
    <Svg {...p}>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6z" />
      <motion.path d="m9 12 2 2 4-4" variants={tick} />
    </Svg>
  );
}

export function IconBook(p: IconProps) {
  const flip: Variants = {
    rest: { scaleX: 1, opacity: 0 },
    hover: { scaleX: [1, -1], opacity: [1, 1, 0], transition: { duration: 0.6, ease: 'easeInOut' } },
  };
  const right = 'M12 7a4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3z';
  return (
    <Svg {...p}>
      <path d="M12 7a4 4 0 0 0-4-4H3a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h6a3 3 0 0 1 3 3z" />
      <path d={right} />
      <motion.path d={right} variants={flip} style={{ originX: 0 }} className="fill-current/15" />
    </Svg>
  );
}

export function IconSparkles(p: IconProps) {
  const star: Variants = { rest: { rotate: 0, scale: 1 }, hover: { rotate: [0, 90], scale: [1, 0.8, 1], transition: t } };
  const twinkle: Variants = { rest: { opacity: 1, scale: 1 }, hover: { opacity: [1, 0, 1], scale: [1, 0, 1.2, 1], transition: { ...t, delay: 0.1 } } };
  return (
    <Svg {...p}>
      <motion.path
        variants={star}
        d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"
      />
      <motion.path variants={twinkle} d="M20 3v4M22 5h-4" />
      <motion.path variants={twinkle} d="M4 17v2M5 18H3" />
    </Svg>
  );
}

export function IconUser(p: IconProps) {
  const head: Variants = { rest: { y: 0 }, hover: { y: [0, -2, 0], transition: t } };
  return (
    <Svg {...p}>
      <motion.circle cx="12" cy="8" r="5" variants={head} />
      <path d="M20 21a8 8 0 0 0-16 0" />
    </Svg>
  );
}

/** The streak flame (layered, violet aura). Unlit: grey outline. See Flame.tsx. */
export function IconFlame({ lit = true, size = 20, className }: IconProps & { lit?: boolean }) {
  return <Flame lit={lit} size={size} className={className} />;
}

/** Draws itself in. */
export function IconCheck(p: IconProps) {
  return (
    <Svg {...p} strokeWidth={2.6}>
      <motion.path d="M20 6 9 17l-5-5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, ease: 'easeOut', delay: 0.05 }} />
    </Svg>
  );
}

export function IconSun(p: IconProps) {
  const rays: Variants = { rest: { rotate: 0 }, hover: { rotate: 45, transition: bouncy } };
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="4" />
      <motion.path variants={rays} d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </Svg>
  );
}

export function IconMoon(p: IconProps) {
  const moon: Variants = { rest: { rotate: 0 }, hover: { rotate: [0, -18, 10, 0], transition: t } };
  return (
    <Svg {...p}>
      <motion.path variants={moon} d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </Svg>
  );
}

export function IconLogout(p: IconProps) {
  const arrow: Variants = { rest: { x: 0 }, hover: { x: [0, 3, 0], transition: t } };
  return (
    <Svg {...p}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <motion.path variants={arrow} d="m16 17 5-5-5-5M21 12H9" />
    </Svg>
  );
}

export function IconSend(p: IconProps) {
  const plane: Variants = { rest: { x: 0, y: 0 }, hover: { x: [0, 3, -2, 0], y: [0, -3, 2, 0], transition: { duration: 0.6, ease: 'easeInOut' } } };
  return (
    <Svg {...p}>
      <motion.g variants={plane}>
        <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
        <path d="m21.854 2.147-10.94 10.939" />
      </motion.g>
    </Svg>
  );
}

export function IconArrowUpRight(p: IconProps) {
  const arrow: Variants = { rest: { x: 0, y: 0 }, hover: { x: 2, y: -2, transition: bouncy } };
  return (
    <Svg {...p}>
      <motion.path variants={arrow} d="M7 7h10v10M7 17 17 7" />
    </Svg>
  );
}

export const STAR =
  'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z';

/** Star that pops when it turns on. */
export function IconStar({ on, ...p }: IconProps & { on: boolean }) {
  return (
    <Svg {...p} strokeWidth={0}>
      <motion.path
        d={STAR}
        initial={false}
        animate={on ? { scale: [0.6, 1.25, 1], rotate: [0, 12, 0] } : { scale: 1, rotate: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className={on ? 'fill-caliper' : 'fill-line'}
      />
    </Svg>
  );
}

export function IconTrophy(p: IconProps) {
  const cup: Variants = { rest: { rotate: 0 }, hover: { rotate: [0, -10, 8, 0], transition: t } };
  return (
    <Svg {...p}>
      <motion.g variants={cup}>
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16" />
        <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
      </motion.g>
    </Svg>
  );
}

export function IconBookmark(p: IconProps) {
  const mark: Variants = { rest: { y: 0 }, hover: { y: [0, 2, 0], transition: t } };
  return (
    <Svg {...p}>
      <motion.path variants={mark} d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
    </Svg>
  );
}

export function IconInstagram(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <path d="M17.5 6.5h.01" />
    </Svg>
  );
}

export function IconLinkedin(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </Svg>
  );
}

export function IconGithub(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65S8.93 17.38 9 18v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </Svg>
  );
}
