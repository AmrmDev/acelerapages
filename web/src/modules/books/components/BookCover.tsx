import { useState } from 'react';
import { cn } from '@/shared/lib/cn';
import { useOpenLibraryCover } from '../hooks';
import { coverImageUrl } from '../openLibrary';
import { RealCover } from './RealCover';

// Books rarely have cover_url (the API creates them from title + author).
// Order: cover_url from the API → real cover from Open Library → a
// typographic cover generated from the title (always drawn underneath, so
// nothing jumps while the real one loads or when there is none).
const palettes = [
  ['#1d1b4b', '#7b5cff', '#f4f0ff'],
  ['#3b0d1a', '#ff3d77', '#ffe9ef'],
  ['#0b3b33', '#14c8a8', '#e6fff8'],
  ['#3d1f00', '#ff7a18', '#fff1e3'],
  ['#0a2547', '#2a7bff', '#e8f1ff'],
  ['#2a2a12', '#c6f432', '#f8ffe0'],
];

function hash(s: string) {
  let h = 7;
  for (const c of s) h = (h * 33 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** [background, accent blob, ink] for a typographic cover. Empty → Shark Blue. */
export function coverPalette(title: string, author: string): readonly [string, string, string] {
  if (!title.trim() && !author.trim()) return palettes[4] as [string, string, string];
  return palettes[hash(title + author) % palettes.length] as [string, string, string];
}

const sizes = {
  xs: 'w-9 h-12 rounded-md p-1 text-[5px]',
  sm: 'w-14 h-20 rounded-lg p-1.5 text-[8px]',
  md: 'w-28 h-40 rounded-xl p-3 text-[11px]',
  lg: 'w-44 h-64 rounded-2xl p-4 text-[15px]',
};

export function BookCover({
  title,
  author,
  coverUrl,
  size = 'md',
  lookup = true,
  className,
}: {
  title: string;
  author: string;
  coverUrl?: string;
  size?: keyof typeof sizes;
  /** Search Open Library for the real cover. Off for made-up books (404 page). */
  lookup?: boolean;
  className?: string;
}) {
  const base = cn('relative shrink-0 overflow-hidden shadow-xl shadow-black/25', sizes[size], className);
  const { data: olId } = useOpenLibraryCover(title, author, lookup && !coverUrl);
  const [failed, setFailed] = useState<string | null>(null);
  // M (~180px wide) is enough for every size and loads much faster than L.
  const src = coverUrl || (olId ? coverImageUrl(olId, 'M') : '');
  const showImg = !!src && failed !== src;

  const [bg, ink, paper] = coverPalette(title, author);
  return (
    <div className={cn(base, 'flex flex-col justify-between')} style={{ background: bg, color: paper }} aria-label={`Capa de ${title}`} role="img">
      <span className="absolute inset-y-0 left-0 w-[6%] bg-black/25" />
      <span className="absolute -right-1/4 -top-1/4 size-3/4 rounded-full opacity-80 blur-[1px]" style={{ background: ink }} />
      {size !== 'xs' && (
        <span className="relative font-serif text-[1.4em] font-semibold italic leading-[1.05] [overflow-wrap:anywhere] hyphens-auto" lang="pt-BR">
          {title}
        </span>
      )}
      {(size === 'md' || size === 'lg') && (
        <span className="relative text-[0.85em] font-medium uppercase tracking-wider opacity-80">{author}</span>
      )}
      {showImg && <RealCover key={src} src={src} onFail={() => setFailed(src)} />}
    </div>
  );
}
