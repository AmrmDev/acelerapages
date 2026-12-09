import { Fragment, type ElementType, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/shared/lib/cn';

// motion.create must be stable across renders, or the text remounts.
const tags = new Map<ElementType, ElementType>();
const motionTag = (as: ElementType) => {
  if (!tags.has(as)) tags.set(as, motion.create(as as 'p'));
  return tags.get(as)!;
};

/**
 * Two-tone sentence that lights up word by word. Wrap words in **double
 * asterisks** to make them bold/bright; the rest stays regular and softer.
 * `slots` replaces {0}, {1}… with inline elements (stickers, chips).
 */
export function RevealText({
  text,
  as = 'p',
  className,
  delay = 0,
  slots = [],
}: {
  text: string;
  as?: ElementType;
  className?: string;
  delay?: number;
  slots?: ReactNode[];
}) {
  const Tag = motionTag(as);
  const tokens: { word: string; bold: boolean; slot?: number }[] = [];
  text.split(/(\*\*[^*]+\*\*|\{\d+\})/).forEach((part) => {
    if (!part) return;
    const slot = part.match(/^\{(\d+)\}$/);
    if (slot) return tokens.push({ word: '', bold: false, slot: Number(slot[1]) });
    const bold = part.startsWith('**');
    part
      .replace(/\*\*/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .forEach((word) => tokens.push({ word, bold }));
  });

  return (
    <Tag
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.4 }}
      transition={{ staggerChildren: 0.045, delayChildren: delay }}
      className={cn('text-balance', className)}
    >
      {tokens.map((t, i) => (
        <Fragment key={i}>
          <motion.span
            variants={{ hidden: { opacity: 0.12, filter: 'blur(4px)' }, show: { opacity: 1, filter: 'blur(0px)' } }}
            transition={{ duration: 0.45 }}
            className={cn('inline-block', t.bold ? 'font-bold text-fg' : 'font-normal text-fg/75')}
          >
            {t.slot !== undefined ? slots[t.slot] : t.word}
          </motion.span>{' '}
        </Fragment>
      ))}
    </Tag>
  );
}
