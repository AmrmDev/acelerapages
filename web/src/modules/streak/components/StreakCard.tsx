import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AnimatedNumber } from '@/shared/motion/AnimatedNumber';
import { Burst } from '@/shared/motion/Burst';
import { bouncy } from '@/shared/motion/presets';
import { HoverCard } from '@/shared/motion/HoverCard';
import { IconFlame } from '@/shared/ui';
import { useMyStreak } from '../hooks';

/**
 * Duolingo-style streak card. Rule (domain/streak.go): a day counts when
 * the user posts or votes; with nothing yet today the streak still counts
 * from yesterday — so "today" is a nudge, not a loss. When the number goes
 * up, the flame jumps and confetti pops.
 */
export function StreakCard() {
  const { data } = useMyStreak();
  const current = data?.current ?? 0;
  const longest = data?.longest ?? 0;

  const prev = useRef<number | null>(null);
  const [fire, setFire] = useState(0);
  useEffect(() => {
    if (prev.current !== null && current > prev.current) setFire((f) => f + 1);
    prev.current = current;
  }, [current]);

  const progress = longest ? Math.min(1, current / longest) : 0;

  return (
    <HoverCard tilt={4} className="rounded-[28px] shadow-pop">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#1a0b2e] via-[#3b0f74] to-[#6d28d9] p-6 text-white"
      >
        <motion.div
          key={fire}
          className="absolute right-3 top-3"
          initial={fire ? { scale: 0.6, rotate: -10 } : false}
          animate={{ scale: 1, rotate: 0 }}
          transition={bouncy}
        >
          <IconFlame size={current > 0 ? 92 : 72} lit={current > 0} className="text-white/30" />
        </motion.div>

        <p className="relative text-[13px] font-medium text-white/85">Sua sequência</p>
        <p className="relative mt-1 flex items-baseline gap-2">
          <span className="relative">
            <AnimatedNumber value={current} className="text-6xl font-bold tabular-nums tracking-tighter" />
            <Burst fire={fire} radius={60} />
          </span>
          <span className="text-lg font-semibold">{current === 1 ? 'dia' : 'dias'}</span>
        </p>

        <div className="relative mt-5 h-2 overflow-hidden rounded-full bg-white/15" aria-hidden>
          <motion.span
            className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-gradient-to-r from-[#ff7a18] to-[#ffd23f]"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: progress }}
            transition={{
              type: 'spring',
              stiffness: 60,
              damping: 16,
              delay: 0.2,
            }}
          />
        </div>

        <AnimatePresence mode="wait">
          <motion.p
            key={current === 0 ? 'off' : 'on'}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="relative mt-4 text-sm text-white/90"
          >
            {current === 0
              ? 'Poste ou vote para acender a chama.'
              : current >= longest
                ? 'Você está no seu recorde. Não para agora!'
                : `Faltam ${longest - current} para o recorde de ${longest}.`}
          </motion.p>
        </AnimatePresence>
      </motion.div>
    </HoverCard>
  );
}
