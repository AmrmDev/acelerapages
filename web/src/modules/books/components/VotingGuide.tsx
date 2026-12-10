import { motion } from 'motion/react';
import { localWeekday } from '@/shared/lib/time';
import { AnimatedNumber } from '@/shared/motion/AnimatedNumber';
import { list, rise } from '@/shared/motion/presets';
import { IconBook, IconCheck, IconFlame, IconSparkles, StatTile, Timeline } from '@/shared/ui';
import { useSuggestions } from '../hooks';
import { plural } from '@/shared/lib/plural';

const steps = [
  { icon: IconSparkles, title: 'Sugira', text: 'Qualquer membro sugere um livro, a qualquer momento. Cada livro entra uma vez por semana.' },
  { icon: IconCheck, title: 'Vote', text: 'Um voto por pessoa por semana. Depois de confirmado, o voto não muda.' },
  { icon: IconBook, title: 'Leia junto', text: 'O mais votado da semana vira o livro da semana, com link para leitura legal.' },
  { icon: IconFlame, title: 'Mantenha a chama', text: 'Votar e postar contam para a sua sequência de dias.' },
];

/** Ballot numbers + how the vote works (rules from the discovery/README). */
export function VotingGuide() {
  const { data: suggestions } = useSuggestions();
  const total = suggestions?.reduce((n, s) => n + s.vote_count, 0) ?? 0;
  const daysLeft = 7 - localWeekday();

  return (
    <div className="flex flex-col gap-4">
      <motion.div variants={list} initial="hidden" animate="show" className="grid grid-cols-3 gap-3">
        <motion.div variants={rise}>
          <StatTile icon={<IconSparkles size={18} />} value={<AnimatedNumber value={suggestions?.length ?? 0} />} label={plural(suggestions?.length ?? 0, 'sugestão', 'sugestões')} />
        </motion.div>
        <motion.div variants={rise}>
          <StatTile icon={<IconCheck size={18} />} value={<AnimatedNumber value={total} />} label={plural(total, 'voto', 'votos')} tone="mint" />
        </motion.div>
        <motion.div variants={rise}>
          <StatTile
            icon={<IconFlame size={18} />}
            value={daysLeft === 0 ? 'hoje' : <AnimatedNumber value={daysLeft} />}
            label={daysLeft === 0 ? 'a semana termina' : daysLeft === 1 ? 'dia até domingo' : 'dias até domingo'}
            tone="orange"
          />
        </motion.div>
      </motion.div>

      <div className="rounded-[28px] bg-surface p-6 shadow-card">
        <p className="mb-5 text-[11px] font-medium uppercase tracking-[0.22em] text-muted">Como funciona</p>
        <Timeline
          items={steps.map(({ icon: Icon, title, text }, i) => ({
            icon: <Icon size={16} />,
            eyebrow: `Passo ${i + 1}`,
            title,
            text,
            highlight: i === 2,
          }))}
        />
      </div>
    </div>
  );
}
