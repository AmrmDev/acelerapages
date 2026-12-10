import { useId } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/shared/lib/cn';
import { spring } from '@/shared/motion/presets';

interface TabsProps<T extends string> {
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: string }[];
  className?: string;
}

/** Segmented control; the active pill slides between options. */
export function Tabs<T extends string>({ value, onChange, items, className }: TabsProps<T>) {
  const id = useId();
  return (
    <div role="tablist" className={cn('inline-flex rounded-full bg-surface-2 p-1', className)}>
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button
            key={it.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(it.value)}
            className={cn('relative h-8 rounded-full px-3.5 text-[13px] font-medium transition-colors', active ? 'text-bg' : 'text-muted hover:text-fg')}
          >
            {active && <motion.span layoutId={`tab-${id}`} className="absolute inset-0 rounded-full bg-fg" transition={spring} />}
            <span className="relative">{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}
