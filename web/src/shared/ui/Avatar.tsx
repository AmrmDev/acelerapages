import { useState } from 'react';
import { cn } from '@/shared/lib/cn';

const gradients = [
  'from-flame-from to-flame-to',
  'from-violet-from to-violet-to',
  'from-mint-from to-mint-to',
  'from-ocean-from to-ocean-to',
];

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

interface AvatarProps {
  name: string;
  src?: string;
  size?: number;
  className?: string;
  ring?: boolean;
}

/**
 * Photo when there is one (Discord avatar or PATCH /me photo), otherwise
 * initials on a gradient picked from the name. Feed posts only carry the
 * author's name, so they always use the fallback.
 */
export function Avatar({ name, src, size = 36, className, ring }: AvatarProps) {
  const [broken, setBroken] = useState<string | null>(null);
  const showImg = src && broken !== src;
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-gradient-to-br font-semibold text-white',
        gradients[hash(name) % gradients.length],
        ring && 'ring-2 ring-bg',
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.38) }}
      aria-hidden={!name}
      title={name}
    >
      {showImg ? (
        <img src={src} alt="" className="size-full object-cover" onError={() => setBroken(src)} />
      ) : (
        initials(name)
      )}
    </span>
  );
}

/** Overlapping avatars, like "who's reading now". */
export function AvatarStack({ people, size = 28, max = 5 }: { people: { name: string; src?: string }[]; size?: number; max?: number }) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <span className="flex items-center">
      {shown.map((p, i) => (
        <Avatar key={p.name + i} name={p.name} src={p.src} size={size} ring className={i > 0 ? '-ml-2' : ''} />
      ))}
      {rest > 0 && (
        <span
          className="-ml-2 inline-flex items-center justify-center rounded-full bg-surface-2 text-[11px] font-semibold text-muted ring-2 ring-bg"
          style={{ width: size, height: size }}
        >
          +{rest}
        </span>
      )}
    </span>
  );
}
