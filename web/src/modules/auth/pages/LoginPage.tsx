import { useRef, useState, type ReactNode } from 'react';
import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react';
import { Navigate, useLocation } from 'react-router';
import { USE_MOCKS } from '@/shared/api/client';
import { isoWeek, localWeekday, weekLabel } from '@/shared/lib/time';
import { AnimatedNumber } from '@/shared/motion/AnimatedNumber';
import { ease } from '@/shared/motion/presets';
import { ScrollWords } from '@/shared/motion/ScrollWords';
import { Shape } from '@/shared/motion/Shapes';
import { Spark, StarField } from '@/shared/motion/Stars';
import { HoverCard } from '@/shared/motion/HoverCard';
import { Tilt } from '@/shared/motion/Tilt';
import {
  Eyebrow,
  IconBook,
  IconBookmark,
  IconCheck,
  IconFlame,
  IconSparkles,
  IconStar,
  Avatar,
  Flame,
  Logo,
  StatTile,
  StatusDot,
  Sticker,
  Timeline,
} from '@/shared/ui';
import { BookCover, useBookOfTheWeek } from '@/modules/books';
import { startDiscordLogin } from '../api';
import { useAuth } from '../AuthProvider';

/**
 * Landing + login (/login). Long scroll in the spirit of javii.es: a giant
 * wordmark that shrinks away, a manifesto that lights up as you scroll,
 * stacked cards for the three habits, the live book of the week (public
 * endpoint) and the week as a timeline. Mixed with a Discord-like night
 * sky: twinkling sparkles, heavy all-caps headings, white pill buttons, a
 * showcase of the app's own components and a big footer. Every claim is a rule of the
 * product (README / discovery); illustrations are marked as examples.
 */
export function LoginPage() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/" replace />;

  return (
    <main className="dark relative min-h-dvh overflow-x-clip bg-[#141416] text-white selection:bg-accent">
      <NavPill />
      <Hero />
      <Manifesto />
      <Showcase />
      <Habits />
      <ClubChat />
      <ThisWeek />
      <YourWeek />
      <FinalCta />
    </main>
  );
}

// ---------- pieces ----------

function DiscordIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.4C.6 9 0 13.6.3 18.1a19.9 19.9 0 0 0 6 3l1.3-2a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 11.8 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.4-13.7ZM8.5 15.4c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4Zm7 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4Z" />
    </svg>
  );
}

/** White pill, the page's one loud button. */
function LoginButton({ size = 'lg', label = 'Entrar com Discord', className }: { size?: 'sm' | 'lg'; label?: string; className?: string }) {
  const from = (useLocation().state as { from?: string } | null)?.from;
  return (
    <motion.button
      type="button"
      onClick={() => startDiscordLogin(from)}
      whileHover={{ y: -2, boxShadow: '0 14px 32px -8px rgb(93 107 255 / 0.55)' }}
      whileTap={{ scale: 0.97 }}
      className={`inline-flex items-center gap-2 rounded-full bg-white font-semibold text-[#141416] shadow-[0_8px_20px_-8px_rgb(0_0_0/0.6)] ${size === 'sm' ? 'h-9 px-4 text-[13px]' : 'h-14 px-7 text-[16px]'} ${className ?? ''}`}
    >
      <DiscordIcon className={size === 'sm' ? 'size-4' : 'size-5'} /> {label}
    </motion.button>
  );
}

const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

const navLinks: [string, string][] = [
  ['O clube', 'manifesto'],
  ['Na prática', 'por-dentro'],
  ['Como funciona', 'como-funciona'],
  ['Comunidade', 'comunidade'],
  ['Livro da semana', 'livro-da-semana'],
];

/** Hides while you scroll down to read, comes back as soon as you scroll up. */
function NavPill() {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  useMotionValueEvent(scrollY, 'change', (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    if (y < 80) setHidden(false);
    else if (y > prev + 4) setHidden(true);
    else if (y < prev - 4) setHidden(false);
  });
  return (
    <motion.nav
      initial={{ y: -60, opacity: 0 }}
      animate={hidden ? { y: -110, opacity: 0 } : { y: 0, opacity: 1 }}
      transition={{ duration: 0.45, ease }}
      className="fixed inset-x-0 top-5 z-50 mx-auto flex w-fit items-center gap-1 rounded-full bg-[#202026]/85 p-2 pl-5 text-[15px] shadow-[0_10px_30px_-10px_rgb(0_0_0/0.8)] backdrop-blur-xl"
    >
      <Logo className="mr-4 text-[19px]" />
      {navLinks.map(([label, id]) => (
        <motion.button
          key={id}
          onClick={() => go(id)}
          whileHover={{ y: -1 }}
          className="hidden rounded-full px-4 py-2 font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white lg:block"
        >
          {label}
        </motion.button>
      ))}
      <LoginButton size="sm" label="Entrar" className="ml-2 !h-11 !px-5 !text-[15px]" />
    </motion.nav>
  );
}

// Covers float around the wordmark; closer ones follow the pointer more.
const floating = [
  { title: 'Dom Casmurro', author: 'Machado de Assis', pos: 'left-[5%] top-[18%]', r: -8, depth: 26 },
  { title: 'A Metamorfose', author: 'Franz Kafka', pos: 'right-[7%] top-[14%]', r: 7, depth: 18 },
  { title: 'Frankenstein', author: 'Mary Shelley', pos: 'left-[12%] bottom-[8%]', r: 5, depth: 34 },
  { title: 'Orgulho e Preconceito', author: 'Jane Austen', pos: 'right-[4%] bottom-[12%]', r: -6, depth: 22 },
];

function FloatingCover({ b, i, mx, my }: { b: (typeof floating)[number]; i: number; mx: MotionValue<number>; my: MotionValue<number> }) {
  const x = useTransform(mx, (v) => v * b.depth);
  const y = useTransform(my, (v) => v * b.depth);
  return (
    <motion.div className={`absolute ${b.pos}`} style={{ x, y }}>
      <motion.div
        initial={{ opacity: 0, scale: 0.7, rotate: b.r * 2, y: 40 }}
        animate={{ opacity: 1, scale: 1, rotate: b.r, y: [0, -10, 0] }}
        transition={{
          opacity: { duration: 0.6, delay: 0.7 + i * 0.08 },
          scale: { type: 'spring', stiffness: 140, damping: 14, delay: 0.7 + i * 0.08 },
          rotate: { type: 'spring', stiffness: 140, damping: 14, delay: 0.7 + i * 0.08 },
          y: { duration: 6 + i, repeat: Infinity, ease: 'easeInOut', delay: 1.2 + i * 0.3 },
        }}
      >
        <BookCover title={b.title} author={b.author} size="md" />
      </motion.div>
    </motion.div>
  );
}

function Hero() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.82]);
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const y = useTransform(scrollYProgress, [0, 1], [0, 120]);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const mx = useSpring(rawX, { stiffness: 60, damping: 18 });
  const my = useSpring(rawY, { stiffness: 60, damping: 18 });
  const week = isoWeek();

  return (
    <section
      ref={ref}
      className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[radial-gradient(120%_80%_at_50%_0%,#1b2a7a_0%,#121848_38%,#141416_78%)] px-6"
      onPointerMove={(e) => {
        rawX.set(e.clientX / window.innerWidth - 0.5);
        rawY.set(e.clientY / window.innerHeight - 0.5);
      }}
    >
      <StarField />
      <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
        {floating.map((b, i) => (
          <FloatingCover key={b.title} b={b} i={i} mx={mx} my={my} />
        ))}
      </div>

      <motion.div style={{ scale, opacity, y }} className="relative z-10 flex flex-col items-start">
        <h1 className="text-[19vw] leading-[0.82] tracking-[-0.065em] md:text-[11.5rem]" aria-label="Leia junto.">
          {['leia', 'junto.'].map((word, w) => (
            <span key={word} className="block overflow-hidden pb-[0.06em]" aria-hidden>
              <motion.span
                className={w === 0 ? 'inline-block font-light text-white/35' : 'inline-block font-black'}
                initial={{ y: '105%' }}
                animate={{ y: 0 }}
                transition={{ duration: 0.9, ease, delay: 0.15 + w * 0.12 }}
              >
                {w === 1 ? (
                  <>
                    junto<span className="text-accent-text">.</span>
                  </>
                ) : (
                  word
                )}
              </motion.span>
            </span>
          ))}
        </h1>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease, delay: 0.6 }}
          className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3"
        >
          <LoginButton />
          <button type="button" onClick={() => go('livro-da-semana')} className="h-14 rounded-full bg-white/10 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-white/15">
            Ver o livro da semana
          </button>
        </motion.div>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="mt-6">
          <StatusDot className="text-[15px] text-white/75">
            <b className="font-semibold text-white">{weekLabel(week)}</b> · votação aberta
          </StatusDot>
        </motion.div>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="mt-2 text-[15px] text-white/65">
          O clube do livro do AceleraDev. Só para membros do servidor no Discord.{USE_MOCKS && ' (modo demonstração)'}
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.05, duration: 0.5, ease }} className="mt-6">
          <PoweredBy />
        </motion.div>
      </motion.div>

      <motion.button
        onClick={() => go('manifesto')}
        aria-label="Rolar para baixo"
        className="absolute bottom-8 left-1/2 -translate-x-1/2 text-[11px] uppercase tracking-[0.3em] text-white/55"
        animate={{ y: [0, 6, 0] }}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
      >
        role
      </motion.button>
    </section>
  );
}

const sideStickers: { tone: Parameters<typeof Sticker>[0]['tone']; label: string; icon?: ReactNode; pos: string; r: number }[] = [
  { tone: 'sky', label: 'Resenhas', icon: <IconStar on size={14} />, pos: 'left-[4%] top-[8%]', r: -7 },
  { tone: 'ink', label: 'Discord', pos: 'left-[11%] top-[34%]', r: 4 },
  { tone: 'blue', label: 'Lendo agora', icon: <IconBook size={14} />, pos: 'left-[6%] top-[52%]', r: -5 },
  { tone: 'pink', label: 'Votação', icon: <IconCheck size={14} />, pos: 'left-[12%] top-[74%]', r: 6 },
  { tone: 'yellow', label: 'Livro da semana', icon: <IconBookmark size={14} />, pos: 'right-[5%] top-[10%]', r: 5 },
  { tone: 'sky', label: 'Leitura legal', pos: 'right-[9%] top-[30%]', r: -4 },
  { tone: 'green', label: 'Domínio público', pos: 'right-[4%] top-[52%]', r: 7 },
  { tone: 'violet', label: 'Sem ranking de pessoas', pos: 'right-[8%] top-[72%]', r: -6 },
  { tone: 'orange', label: 'Sequência', icon: <IconFlame size={14} />, pos: 'right-[14%] top-[88%]', r: 3 },
];

function Manifesto() {
  return (
    <section id="manifesto" className="relative flex min-h-[110vh] items-center justify-center px-6 py-32">
      <div className="absolute inset-0 hidden lg:block">
        {sideStickers.map((s, i) => (
          <span key={s.label} className={`absolute ${s.pos}`}>
            <Sticker tone={s.tone} rotate={s.r} icon={s.icon} delay={i * 0.04}>
              {s.label}
            </Sticker>
          </span>
        ))}
      </div>
      <div className="relative max-w-2xl">
        <ScrollWords
          className="text-3xl leading-[1.25] tracking-tight sm:text-[2.6rem]"
          text="O **Pages** é o **clube do livro** do **AceleraDev.** Você posta o que está {0} escreve {1} e vota no {2} da semana. Cada dia lendo **mantém acesa** a sua {3}"
          slots={[
            <Sticker key="a" tone="blue" rotate={-3} icon={<IconBook size={14} />} className="align-middle text-[0.45em]">
              lendo,
            </Sticker>,
            <Sticker key="b" tone="yellow" rotate={4} icon={<IconStar on size={14} />} className="align-middle text-[0.45em]">
              resenhas
            </Sticker>,
            <Sticker key="c" tone="pink" rotate={-4} icon={<IconCheck size={14} />} className="align-middle text-[0.45em]">
              livro
            </Sticker>,
            <Sticker key="d" tone="orange" rotate={3} icon={<IconFlame size={14} lit />} className="align-middle text-[0.45em]">
              chama.
            </Sticker>,
          ]}
        />
      </div>
    </section>
  );
}

// ---------- stacked habit cards ----------

function StackCard({ index, children, className }: { index: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.9]);
  const dim = useTransform(scrollYProgress, [0, 1], [0, 0.5]);
  return (
    <div ref={ref} className="h-[85vh]">
      <motion.div
        style={{ scale, top: `calc(10vh + ${index * 22}px)` }}
        className={`sticky mx-auto flex h-[72vh] max-h-[640px] w-full max-w-5xl origin-top overflow-hidden rounded-[40px] ${className}`}
      >
        {children}
        <motion.span style={{ opacity: dim }} className="pointer-events-none absolute inset-0 bg-black" />
      </motion.div>
    </div>
  );
}

function CardText({ n, title, text, dark = true }: { n: string; title: ReactNode; text: string; dark?: boolean }) {
  return (
    <div className="flex flex-col justify-between p-8 sm:p-12 md:w-[44%]">
      <span className={`text-[12px] font-medium tracking-[0.25em] ${dark ? 'text-white/45' : 'text-black/45'}`}>{n}</span>
      <div>
        <h3 className="text-4xl font-bold leading-[0.95] tracking-tighter sm:text-5xl">{title}</h3>
        <p className={`mt-4 max-w-sm text-[15px] leading-relaxed ${dark ? 'text-white/65' : 'text-black/60'}`}>{text}</p>
      </div>
    </div>
  );
}

const example = <span className="absolute right-5 top-5 rounded-full bg-black/25 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/70">exemplo</span>;

function Habits() {
  return (
    <section id="como-funciona" className="relative px-4 pb-24 sm:px-6">
      <div className="mx-auto mb-14 max-w-5xl text-center">
        <Eyebrow className="text-white/45">Como funciona</Eyebrow>
        <h2 className="mt-2 text-5xl font-black uppercase tracking-tight sm:text-7xl">Três hábitos.</h2>
      </div>

      <StackCard index={0} className="bg-[#1d1d22] shadow-[0_30px_60px_-20px_rgb(0_0_0/0.8)]">
        <CardText n="01" title={<>Poste o que<br />está lendo.</>} text="Diga em que página ou capítulo você está, ou escreva uma resenha com nota de 1 a 5 quando terminar." />
        <div className="relative hidden flex-1 items-center justify-center bg-gradient-to-br from-[#26262d] to-[#17171b] md:flex">
          {example}
          <div className="flex w-[78%] flex-col gap-3">
            {[
              { t: 'Dom Casmurro', a: 'Machado de Assis', verb: 'está lendo', extra: 'cap. XXXII' },
              { t: 'A Metamorfose', a: 'Franz Kafka', verb: 'resenhou', extra: '★★★★★' },
              { t: 'Frankenstein', a: 'Mary Shelley', verb: 'está lendo', extra: 'p. 142' },
            ].map((p, i) => (
              <motion.div
                key={p.t}
                initial={{ opacity: 0, x: 40 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.6 }}
                transition={{ duration: 0.5, ease, delay: i * 0.12 }}
                className="flex items-center gap-3 rounded-2xl bg-white/[0.07] p-3 shadow-[0_10px_24px_-12px_rgb(0_0_0/0.7)]"
              >
                <BookCover title={p.t} author={p.a} size="sm" />
                <div className="min-w-0">
                  <p className="text-[12px] text-white/50">
                    Você <span className="text-white/70">{p.verb}</span>
                  </p>
                  <p className="truncate font-serif text-lg font-semibold italic">{p.t}</p>
                  <p className="text-[12px] text-caliper">{p.extra}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </StackCard>

      <StackCard index={1} className="bg-[#f5f5f7] text-[#141416]">
        <CardText dark={false} n="02" title={<>Vote no livro<br />da semana.</>} text="Qualquer membro sugere um livro. Cada pessoa tem um voto por semana, e o mais votado vira o livro da semana." />
        <div className="relative hidden flex-1 items-center justify-center bg-gradient-to-br from-white to-[#e9eaee] md:flex">
          <span className="absolute right-5 top-5 rounded-full bg-black/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-black/55">exemplo</span>
          <div className="flex w-[78%] flex-col gap-2.5">
            {[
              ['Dom Casmurro', 'Machado de Assis', 0.9],
              ['Frankenstein', 'Mary Shelley', 0.6],
              ['Orgulho e Preconceito', 'Jane Austen', 0.3],
            ].map(([t, a, w], i) => (
              <div key={t as string} className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-white p-2.5 pr-4 shadow-[0_8px_20px_-10px_rgb(16_24_40/0.25)]">
                <motion.span
                  className="absolute inset-y-0 left-0 w-full origin-left bg-accent/12"
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: w as number }}
                  viewport={{ once: true, amount: 0.6 }}
                  transition={{ type: 'spring', stiffness: 60, damping: 16, delay: 0.2 + i * 0.1 }}
                />
                <span className="relative w-4 text-center font-bold text-black/40">{i + 1}</span>
                <span className="relative">
                  <BookCover title={t as string} author={a as string} size="xs" />
                </span>
                <span className="relative flex-1 truncate font-serif font-semibold italic">{t as string}</span>
                <span className={`relative rounded-full px-3 py-1 text-[12px] font-semibold ${i === 0 ? 'bg-accent text-white' : 'bg-black/5 text-black/60'}`}>
                  {i === 0 ? 'Seu voto' : 'Votar'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </StackCard>

      <StackCard index={2} className="bg-gradient-to-br from-[#1a0b2e] via-[#3b0f74] to-[#6d28d9]">
        <CardText n="03" title={<>Mantenha<br />a chama.</>} text="Postar e votar contam como dia de leitura. Dias seguidos viram a sua sequência, que aparece no seu perfil e no feed." />
        <div className="relative hidden flex-1 flex-col items-center justify-center gap-6 md:flex">
          {example}
          <motion.div
            initial={{ scale: 0.4, rotate: -20 }}
            whileInView={{ scale: 1, rotate: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ type: 'spring', stiffness: 120, damping: 10 }}
            className="flex size-40 items-center justify-center rounded-[44px] bg-white/10 shadow-[0_0_80px_-10px_rgb(168_85_247/0.7)]"
          >
            <IconFlame size={84} lit />
          </motion.div>
          <p className="text-6xl font-bold tracking-tighter">
            <InViewCount to={7} /> <span className="text-2xl font-semibold text-white/70">dias</span>
          </p>
          <div className="flex gap-2">
            {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, i) => (
              <motion.span
                key={i}
                initial={{ scale: 0 }}
                whileInView={{ scale: 1 }}
                viewport={{ once: true }}
                transition={{ type: 'spring', stiffness: 400, damping: 14, delay: 0.3 + i * 0.07 }}
                className="flex size-9 items-center justify-center rounded-full bg-white text-[12px] font-bold text-[#3b0f74]"
              >
                {d}
              </motion.span>
            ))}
          </div>
        </div>
      </StackCard>
    </section>
  );
}

function InViewCount({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center center'] });
  const v = useTransform(scrollYProgress, [0, 1], [1, to]);
  const rounded = useTransform(v, (x) => Math.round(x));
  return (
    <motion.span ref={ref} className="tabular-nums">
      {rounded}
    </motion.span>
  );
}

// ---------- live book of the week (public endpoint) ----------

function ThisWeek() {
  const { data } = useBookOfTheWeek();
  const s = data?.suggestion;
  return (
    <section id="livro-da-semana" className="relative px-6 py-32">
      <Shape kind="flower" color="#2f80f5" size={70} className="left-[8%] top-16" />
      <Shape kind="star" color="#f6c400" size={46} className="right-[12%] top-24" delay={0.1} />
      <Shape kind="burst" color="#ff2d55" size={52} className="bottom-20 left-[18%]" delay={0.2} />

      <div className="mx-auto flex max-w-5xl flex-col items-center gap-14 md:flex-row md:justify-between">
        <div className="max-w-lg">
          <Eyebrow className="text-white/45">Agora no clube · {data ? weekLabel(data.week) : weekLabel(isoWeek())}</Eyebrow>
          {s?.book ? (
            <>
              <h2 className="mt-3 text-4xl font-light tracking-tight text-white/40 sm:text-5xl">Nesta semana a turma lê</h2>
              <p className="mt-1 font-serif text-5xl font-semibold italic leading-[0.95] tracking-tight sm:text-7xl">{s.book.title}</p>
              <p className="mt-3 text-white/60">{s.book.author}</p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-white/10 px-4 py-2 text-[13px] font-semibold">
                  <AnimatedNumber value={data!.votes} /> {data!.votes === 1 ? 'voto' : 'votos'} até agora
                </span>
                {s.book.pdf_url && (
                  <a href={s.book.pdf_url} target="_blank" rel="noreferrer" className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#141416] transition-transform hover:scale-105">
                    Ler agora ↗
                  </a>
                )}
              </div>
            </>
          ) : (
            <>
              <h2 className="mt-3 text-5xl font-bold tracking-tighter sm:text-6xl">
                <span className="font-light text-white/40">A votação</span> está aberta.
              </h2>
              <p className="mt-4 text-white/60">O livro mais votado da semana vira o livro da semana. Entre e sugira o primeiro.</p>
            </>
          )}
        </div>
        {s?.book && (
          <motion.div initial={{ rotate: 12, y: 40, opacity: 0 }} whileInView={{ rotate: 5, y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 90, damping: 14 }}>
            <Tilt>
              <BookCover title={s.book.title} author={s.book.author} coverUrl={s.book.cover_url} size="lg" className="shadow-2xl shadow-black/60" />
            </Tilt>
          </motion.div>
        )}
      </div>
    </section>
  );
}

// ---------- the week, as a timeline ----------

function YourWeek() {
  const today = localWeekday();
  return (
    <section id="sua-semana" className="relative px-6 py-28">
      <Shape kind="asterisk" color="#30d158" size={48} className="right-[14%] top-40" />
      <Shape kind="flower" color="#ff9500" size={58} className="bottom-24 right-[22%]" delay={0.15} />
      <Shape kind="star" color="#5e5ce6" size={40} className="left-[10%] top-1/2" delay={0.25} />
      <div className="mx-auto max-w-xl">
        <div className="mb-12 text-center">
          <Eyebrow className="text-white/45">Sua semana</Eyebrow>
          <h2 className="mt-2 text-5xl font-bold tracking-tighter sm:text-6xl">Uma semana no clube.</h2>
        </div>
        <Timeline
          items={[
            { icon: <IconDiscord />, eyebrow: 'Antes de tudo', title: 'Entre com o Discord', text: 'Quem está no servidor do AceleraDev entra direto. Sem cadastro, sem senha nova.' },
            { icon: <IconSparkles size={16} />, eyebrow: 'Qualquer dia', title: 'Sugira um livro', text: 'Título, autor e por que vale a leitura. Cada livro entra uma vez por semana.' },
            {
              icon: <IconCheck size={16} />,
              eyebrow: today === 7 ? 'Hoje é o último dia' : `Até domingo · faltam ${7 - today} ${7 - today === 1 ? 'dia' : 'dias'}`,
              title: 'Vote uma vez',
              text: 'Um voto por pessoa por semana. Depois de confirmado, não muda.',
            },
            { icon: <IconFlame size={16} />, eyebrow: 'Todo dia', title: 'Poste e mantenha a sequência', text: 'Uma atualização de leitura ou uma resenha conta o dia.' },
            { icon: <IconBook size={16} />, eyebrow: 'Resultado', title: 'O mais votado vira o livro da semana', highlight: true },
          ]}
        />
      </div>
    </section>
  );
}

function IconDiscord() {
  return <DiscordIcon className="size-4" />;
}

function FinalCta() {
  return (
    <section className="relative flex min-h-[80vh] flex-col items-center justify-center overflow-hidden bg-[radial-gradient(120%_70%_at_50%_100%,#1b2a7a_0%,#121848_35%,#141416_75%)] px-6 pt-20 text-center">
      <StarField />
      <Shape kind="burst" color="#2f80f5" size={64} className="left-[14%] top-24" />
      <Shape kind="flower" color="#ff2d55" size={50} className="right-[16%] top-36" delay={0.1} />
      <motion.h2
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, ease }}
        className="text-[17vw] leading-[0.85] tracking-[-0.06em] md:text-[9rem]"
      >
        <span className="mb-6 block text-[13px] font-black uppercase tracking-[0.2em] text-white/60 md:text-[15px]">Chegou ao fim da página.</span>
        <span className="font-light text-white/35">bora ler</span>
        <br />
        <span className="font-black">
          junto<span className="text-accent-text">?</span>
        </span>
      </motion.h2>
      <div className="mt-10">
        <LoginButton label="Entrar com Discord" />
      </div>
      <Footer />
    </section>
  );
}

// ---------- Discord-ish extras ----------

const chat = [
  { name: 'Marina', color: '#30d158', text: 'terminei o cap. XXXII de Dom Casmurro. a Capitu traiu ou não??', time: '20:14' },
  { name: 'Lucas', color: '#ff9500', text: 'votei no Frankenstein, bora que ainda dá tempo', time: '20:16' },
  { name: 'Júlia', color: '#ff2d55', text: '6 dias de sequência 🔥 não posso parar agora', time: '20:21' },
  { name: 'Rafa', color: '#5ac8fa', text: 'postei a resenha de A Metamorfose, 5 estrelas', time: '20:30' },
];

/** The club lives in the community's Discord: the conversation there, the record here. */
function ClubChat() {
  return (
    <section id="comunidade" className="relative scroll-mt-24 px-6 py-32">
      <Spark size={22} className="left-[8%] top-24" />
      <Spark size={12} className="right-[10%] top-16" delay={1} />
      <Spark size={16} className="bottom-20 right-[30%]" delay={2} />
      <div className="mx-auto grid max-w-5xl items-center gap-14 md:grid-cols-2">
        <div>
          <Eyebrow className="text-white/60">Comunidade</Eyebrow>
          <h2 className="mt-3 text-4xl font-black uppercase leading-[0.95] tracking-tight sm:text-6xl">
            A conversa já acontece. <span className="text-[#8b95ff]">Agora fica registrada.</span>
          </h2>
          <p className="mt-6 max-w-md text-[16px] leading-relaxed text-white/70">
            Quem está no servidor do AceleraDev entra com a conta do Discord, sem cadastro nem senha nova. O Pages guarda o que a turma lê, os votos e a sequência de cada um.
          </p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40, rotate: 2 }}
          whileInView={{ opacity: 1, y: 0, rotate: -1.5 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ type: 'spring', stiffness: 80, damping: 16 }}
          className="relative overflow-hidden rounded-[28px] bg-[#1e1f26] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9)]"
        >
          <div className="flex items-center gap-2 bg-[#24252d] px-5 py-3.5 text-[14px] font-semibold">
            <span className="text-white/50">#</span> clube-do-livro
            <span className="ml-auto rounded-full bg-black/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/70">exemplo</span>
          </div>
          <ul className="flex flex-col gap-4 p-5">
            {chat.map((m, i) => (
              <motion.li
                key={m.name}
                initial={{ opacity: 0, x: -16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, ease, delay: 0.25 + i * 0.18 }}
                className="flex gap-3"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-[#141416]" style={{ background: m.color }}>
                  {m.name[0]}
                </span>
                <div className="min-w-0">
                  <p className="text-[13px]">
                    <b className="font-semibold">{m.name}</b> <span className="text-white/50">{m.time}</span>
                  </p>
                  <p className="text-[14px] leading-snug text-white/85">{m.text}</p>
                </div>
              </motion.li>
            ))}
          </ul>
        </motion.div>
      </div>
    </section>
  );
}

function Footer() {
  const cols: [string, [string, string][]][] = [
    ['O clube', [['Como funciona', 'como-funciona'], ['Livro da semana', 'livro-da-semana'], ['Sua semana', 'sua-semana']]],
    ['Regras', [['Um voto por semana', 'sua-semana'], ['Sequência de dias', 'como-funciona'], ['Leitura legal', 'livro-da-semana']]],
  ];
  return (
    <footer className="relative mt-28 w-full max-w-5xl text-left">
      <div className="flex flex-col justify-between gap-10 pb-10 sm:flex-row">
        <div className="max-w-xs">
          <Logo className="text-[15px]" />
          <p className="mt-3 text-[13px] leading-relaxed text-white/60">O clube do livro da comunidade AceleraDev. Feito pela comunidade.</p>
          <PoweredBy className="mt-5" />
        </div>
        <div className="flex gap-16">
          {cols.map(([title, links]) => (
            <div key={title}>
              <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[#8b95ff]">{title}</p>
              <ul className="mt-3 flex flex-col gap-2">
                {links.map(([label, id]) => (
                  <li key={label}>
                    <button type="button" onClick={() => go(id)} className="text-[14px] text-white/75 transition-colors hover:text-white">
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <p aria-hidden className="pointer-events-none select-none pb-12 pt-4 text-center text-[24vw] font-black leading-[1.05] tracking-[-0.06em] text-white/[0.16] md:text-[14rem]">
        pages
      </p>
    </footer>
  );
}

// ---------- the app's own components, on display ----------

/** Bento of real components from inside the app (with example data). */
function Showcase() {
  const tile = (i: number, node: ReactNode, className = '') => (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.55, ease, delay: i * 0.07 }}
      className={className}
    >
      {node}
    </motion.div>
  );
  const readers = [
    { name: 'Marina', book: 'Dom Casmurro', bg: 'bg-[#16284a]' },
    { name: 'Júlia', book: 'Frankenstein', bg: 'bg-[#401624]' },
    { name: 'Lucas', book: 'A Metamorfose', bg: 'bg-[#0f3029]' },
  ];
  return (
    <section id="por-dentro" className="relative scroll-mt-24 px-4 py-28 sm:px-6">
      <div className="mx-auto mb-12 max-w-5xl">
        <Eyebrow className="text-white/60">Na prática</Eyebrow>
        <h2 className="mt-2 max-w-3xl text-5xl font-black uppercase leading-[0.95] tracking-tight sm:text-7xl">
          Por dentro <span className="text-[#8b95ff]">do Pages.</span>
        </h2>
        <p className="mt-4 max-w-lg text-[16px] text-white/70">As mesmas peças que você usa lá dentro. Passe o mouse. (dados de exemplo)</p>
      </div>

      <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-6">
        {tile(
          0,
          <HoverCard tilt={4} className="flex h-full flex-col justify-between rounded-[28px] bg-gradient-to-br from-[#1a0b2e] via-[#3b0f74] to-[#6d28d9] p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[14px] font-medium text-white/85">Sua sequência</p>
                <p className="mt-1 text-6xl font-bold tracking-tighter">
                  <InViewCount to={6} /> <span className="text-xl font-semibold tracking-normal">dias</span>
                </p>
              </div>
              <Flame size={64} />
            </div>
            <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/15">
              <motion.span
                className="block h-full origin-left rounded-full bg-gradient-to-r from-[#ff7a18] to-[#ffd23f]"
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 0.66 }}
                viewport={{ once: true }}
                transition={{ type: 'spring', stiffness: 60, damping: 16, delay: 0.3 }}
              />
            </div>
            <p className="mt-3 text-[14px] text-white/85">Faltam 3 para o recorde de 9.</p>
          </HoverCard>,
          'md:col-span-3 md:row-span-2',
        )}
        {tile(1, <StatTile icon={<IconSparkles size={18} />} value={4} label="sugestões" tone="blue" />, 'md:col-span-3 lg:col-span-1 lg:col-start-4')}
        {tile(2, <StatTile icon={<IconCheck size={18} />} value={6} label="votos" tone="mint" />, 'md:col-span-3 lg:col-span-1')}
        {tile(3, <StatTile icon={<IconBookmark size={18} />} value={2} label="resenhas" tone="yellow" />, 'md:col-span-3 lg:col-span-1')}
        {tile(
          4,
          <HoverCard tilt={3} className="flex h-full flex-col gap-2.5 rounded-[28px] bg-[#1e1f26] p-5">
            <p className="text-[12px] font-medium uppercase tracking-[0.18em] text-white/60">Lendo agora</p>
            {readers.map((r) => (
              <div key={r.name} className={`flex items-center gap-3 rounded-2xl p-2 pr-3 ${r.bg}`}>
                <Avatar name={r.name} size={34} />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold">{r.name}</p>
                  <p className="truncate font-serif text-[12px] italic text-white/75">{r.book}</p>
                </div>
              </div>
            ))}
          </HoverCard>,
          'md:col-span-3',
        )}
        {tile(
          5,
          <HoverCard tilt={3} className="flex h-full flex-col gap-3 rounded-[28px] bg-[#5e5ce6] p-5">
            <p className="text-lg font-semibold tracking-tight">Votação da semana</p>
            {[
              ['Dom Casmurro', 'Machado de Assis', 1],
              ['Frankenstein', 'Mary Shelley', 0.66],
              ['Orgulho e Preconceito', 'Jane Austen', 0.33],
            ].map(([t, a, w], i) => (
              <div key={t as string} className="flex items-center gap-3">
                <span className="w-3 text-[13px] font-bold text-white/80">{i + 1}</span>
                <BookCover title={t as string} author={a as string} size="xs" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif text-[14px] font-semibold italic">{t as string}</p>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/20">
                    <motion.div
                      className="h-full origin-left rounded-full bg-white"
                      initial={{ scaleX: 0 }}
                      whileInView={{ scaleX: w as number }}
                      viewport={{ once: true }}
                      transition={{ type: 'spring', stiffness: 70, damping: 18, delay: 0.2 + i * 0.08 }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </HoverCard>,
          'md:col-span-3',
        )}
        {tile(
          6,
          <HoverCard tilt={3} className="flex h-full items-center gap-5 rounded-[28px] bg-[#1d6ae5] p-6">
            <BookCover title="Dom Casmurro" author="Machado de Assis" size="md" />
            <div className="min-w-0">
              <p className="text-[12px] font-medium uppercase tracking-[0.18em] text-white/80">Livro da semana</p>
              <p className="mt-1 font-serif text-3xl font-semibold italic leading-tight">Dom Casmurro</p>
              <p className="text-[14px] text-white/85">Machado de Assis</p>
              <p className="mt-4 inline-block rounded-full bg-white/20 px-3 py-1 text-[13px] font-semibold">3 votos · liderando</p>
            </div>
          </HoverCard>,
          'md:col-span-3',
        )}
      </div>
    </section>
  );
}

/** The club is an AceleraDev community project. */
function PoweredBy({ className = '' }: { className?: string }) {
  return (
    <motion.span
      whileHover={{ y: -2 }}
      className={`inline-flex items-center gap-2.5 rounded-full bg-[#202026] py-1.5 pl-1.5 pr-4 text-[14px] text-white/70 shadow-[0_10px_24px_-12px_rgb(0_0_0/0.8)] ${className}`}
    >
      <motion.img
        src="/aceleradev.svg"
        alt=""
        aria-hidden
        draggable={false}
        className="size-8 rounded-full"
        whileHover={{ rotate: 360 }}
        transition={{ duration: 0.8, ease }}
      />
      <span>
        Powered by <b className="font-semibold text-white">AceleraDev</b>
      </span>
    </motion.span>
  );
}
