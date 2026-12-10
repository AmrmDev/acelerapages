import { forwardRef, type ReactNode } from 'react';
import { motion, type HTMLMotionProps, type Variants } from 'motion/react';
import { cn } from '@/shared/lib/cn';
import { spring } from '@/shared/motion/presets';

type Variant = 'primary' | 'accent' | 'soft' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-fg text-bg',
  accent: 'bg-accent text-accent-fg shadow-[0_8px_24px_-8px] shadow-accent/60',
  soft: 'bg-surface-2 text-fg hover:bg-line',
  ghost: 'text-muted hover:text-fg hover:bg-surface-2',
};

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3.5 text-[13px]',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-[15px]',
};

// Enabled: lifts on hover, sinks on press. Unavailable: a small "no" shake,
// harder when clicked, so it still feels alive but clearly doesn't act.
const motionStates: Variants = {
  rest: { y: 0, scale: 1, x: 0 },
  hover: { y: -2, scale: 1.03 },
  press: { y: 0, scale: 0.95 },
  nope: { x: [0, -3, 3, -2, 2, 0], transition: { duration: 0.35 } },
  nopeHard: { x: [0, -6, 6, -4, 4, 0], transition: { duration: 0.4 } },
};

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  children?: ReactNode;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

/**
 * Lifts on hover and springs down on press; hover also drives the animated
 * icons inside. Disabled/loading uses aria-disabled (not the native attribute)
 * so it stays hoverable and focusable: it shakes "no" and swallows the click.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, className, children, disabled, onClick, ...props },
  ref,
) {
  const off = !!(disabled || loading);
  return (
    <motion.button
      ref={ref}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
      onClick={(e) => {
        if (off) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
      variants={motionStates}
      initial="rest"
      animate="rest"
      whileHover={off ? 'nope' : 'hover'}
      whileTap={off ? 'nopeHard' : 'press'}
      transition={spring}
      className={cn(
        'relative inline-flex select-none items-center justify-center gap-2 rounded-full font-medium transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        'aria-disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading && <span className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />}
      {children}
    </motion.button>
  );
});
