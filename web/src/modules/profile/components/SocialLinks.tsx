import { motion } from 'motion/react';
import type { User } from '@/modules/auth';
import { rise } from '@/shared/motion/presets';
import { IconGithub, IconInstagram, IconLinkedin } from '@/shared/ui';
import { SOCIAL_NETWORKS } from '../model/social';

const icons = { instagram: IconInstagram, linkedin: IconLinkedin, github: IconGithub };

export function SocialLinks({ user }: { user: User }) {
  const filled = SOCIAL_NETWORKS.filter((n) => user[n.key]);
  if (filled.length === 0) return null;
  return (
    <motion.ul variants={rise} className="flex flex-wrap gap-2" aria-label="Redes sociais">
      {filled.map((n) => {
        const Icon = icons[n.key];
        return (
          <li key={n.key}>
            <a
              href={`${n.baseUrl}${encodeURI(user[n.key])}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-surface-2 px-3 text-[13px] font-medium text-muted transition-colors hover:text-fg"
            >
              <Icon size={15} /> {n.label}
            </a>
          </li>
        );
      })}
    </motion.ul>
  );
}
