import { Fragment, useRef, type ReactNode } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { cn } from '@/shared/lib/cn';

/**
 * Paragraph that lights up word by word AS YOU SCROLL (scroll-linked, not
 * time-based). **Bold** words end bright; the rest end softer. `{0}` slots
 * drop inline elements (stickers) into the sentence.
 */
export function ScrollWords({ text, slots = [], className }: { text: string; slots?: ReactNode[]; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.45'] });

  const tokens: { word: string; bold: boolean; slot?: number }[] = [];
  text.split(/(\*\*[^*]+\*\*|\{\d+\})/).forEach((part) => {
    if (!part) return;
    const slot = part.match(/^\{(\d+)\}$/);
    if (slot) return tokens.push({ word: '', bold: false, slot: Number(slot[1]) });
    const bold = part.startsWith('**');
    part.replace(/\*\*/g, '').split(/\s+/).filter(Boolean).forEach((word) => tokens.push({ word, bold }));
  });

  return (
    <p ref={ref} className={cn('text-balance', className)}>
      {tokens.map((t, i) => (
        <Fragment key={i}>
          <Word progress={scrollYProgress} range={[i / tokens.length, (i + 1) / tokens.length]} bold={t.bold}>
            {t.slot !== undefined ? slots[t.slot] : t.word}
          </Word>{' '}
        </Fragment>
      ))}
    </p>
  );
}

function Word({ progress, range, bold, children }: { progress: MotionValue<number>; range: [number, number]; bold: boolean; children: ReactNode }) {
  const opacity = useTransform(progress, range, [0.14, 1]);
  return (
    <motion.span style={{ opacity }} className={cn('inline-block', bold ? 'font-bold text-white' : 'font-normal text-white/80')}>
      {children}
    </motion.span>
  );
}
