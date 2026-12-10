import { motion, type Variants } from 'motion/react';
import type { User } from '@/modules/auth';
import { IconGithub, IconInstagram, IconLinkedin } from '@/shared/ui';
import { SOCIAL_NETWORKS, type SocialNetwork } from '../model/social';

const icons = { instagram: IconInstagram, linkedin: IconLinkedin, github: IconGithub };

/**
 * Each network in its own brand colors: Instagram's gradient, LinkedIn's
 * blue, GitHub's near-black (with a hairline so it shows on the dark theme).
 */
const brand: Record<SocialNetwork, string> = {
  instagram: 'bg-[linear-gradient(45deg,#feda75_0%,#fa7e1e_22%,#d62976_50%,#962fbf_75%,#4f5bd5_100%)] shadow-[0_6px_18px_-6px_#d62976]',
  linkedin: 'bg-[#0a66c2] shadow-[0_6px_18px_-6px_#0a66c2]',
  github: 'bg-[#1f2328] ring-1 ring-inset ring-white/15 shadow-[0_6px_18px_-6px_rgb(0_0_0/0.6)]',
};

/** How each icon reacts on hover: the camera "clicks", the in nods, the cat wiggles. */
const iconHover: Record<SocialNetwork, Variants['hover']> = {
  instagram: { scale: [1, 0.8, 1.2, 1], rotate: [0, -8, 8, 0], transition: { duration: 0.45 } },
  linkedin: { y: [0, -3, 0], scale: [1, 1.15, 1], transition: { duration: 0.4 } },
  github: { rotate: [0, -14, 12, -6, 0], transition: { duration: 0.5 } },
};

const list: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } } };
const item: Variants = {
  hidden: { opacity: 0, y: 8, scale: 0.9 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 420, damping: 22 } },
};

export function SocialLinks({ user }: { user: User }) {
  const filled = SOCIAL_NETWORKS.filter((n) => user[n.key]);
  if (filled.length === 0) return null;
  return (
    <motion.ul variants={list} initial="hidden" animate="show" className="flex flex-wrap gap-2" aria-label="Redes sociais">
      {filled.map((n) => {
        const Icon = icons[n.key];
        return (
          <motion.li key={n.key} variants={item}>
            <motion.a
              href={`${n.baseUrl}${encodeURI(user[n.key])}`}
              target="_blank"
              rel="noopener noreferrer"
              data-network={n.key}
              initial="rest"
              animate="rest"
              whileHover="hover"
              whileFocus="hover"
              whileTap={{ scale: 0.94 }}
              variants={{ rest: { y: 0 }, hover: { y: -2, transition: { type: 'spring', stiffness: 500, damping: 18 } } }}
              className={`relative isolate inline-flex h-8 items-center gap-1.5 overflow-hidden rounded-full px-3 text-[13px] font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${brand[n.key]}`}
            >
              <motion.span variants={{ rest: { scale: 1, rotate: 0, y: 0 }, hover: iconHover[n.key] }} className="inline-flex">
                <Icon size={15} />
              </motion.span>
              {n.label}
              {/* a light sweep crosses the pill on hover */}
              <motion.span
                aria-hidden
                variants={{ rest: { x: '-120%' }, hover: { x: '120%', transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } } }}
                className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(100deg,transparent_30%,rgb(255_255_255/0.35)_50%,transparent_70%)]"
              />
            </motion.a>
          </motion.li>
        );
      })}
    </motion.ul>
  );
}
