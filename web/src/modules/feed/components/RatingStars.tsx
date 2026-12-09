import { useState } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/shared/lib/cn';
import { IconStar } from '@/shared/ui';

/** 1..5 stars in caliper yellow. Read-only by default; pass onChange to pick. */
export function RatingStars({
  value,
  onChange,
  size = 15,
  className,
}: {
  value: number | null | undefined;
  onChange?: (v: number) => void;
  size?: number;
  className?: string;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value || 0;

  if (!onChange)
    return (
      <span className={cn('inline-flex items-center gap-px', className)} role="img" aria-label={`Nota ${value ?? 0} de 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <IconStar key={n} on={(value ?? 0) >= n} size={size} />
        ))}
      </span>
    );

  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} role="radiogroup" aria-label="Nota" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <motion.button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} de 5`}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHover(n)}
          whileHover={{ scale: 1.15, y: -2 }}
          whileTap={{ scale: 0.85 }}
          className="rounded-md p-0.5"
        >
          <IconStar on={shown >= n} size={size} />
        </motion.button>
      ))}
    </span>
  );
}
