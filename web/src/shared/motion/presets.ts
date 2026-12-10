import type { Transition, Variants } from 'motion/react';

/** One feel for the whole app: quick, soft springs. */
export const spring: Transition = { type: 'spring', stiffness: 420, damping: 34, mass: 0.8 };
export const softSpring: Transition = { type: 'spring', stiffness: 220, damping: 26 };
export const bouncy: Transition = { type: 'spring', stiffness: 520, damping: 18 };
export const ease = [0.22, 1, 0.36, 1] as const; // easeOutQuint-ish

/** Lists: children rise in one after the other. */
export const list: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } },
};

export const rise: Variants = {
  hidden: { opacity: 0, y: 14, filter: 'blur(4px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.45, ease } },
};

/** Route change. */
export const page: Variants = {
  initial: { opacity: 0, y: 10 },
  enter: { opacity: 1, y: 0, transition: { duration: 0.32, ease } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.16, ease } },
};
