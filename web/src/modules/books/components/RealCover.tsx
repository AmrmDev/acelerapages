import { useState } from 'react';
import { motion } from 'motion/react';
import { ease } from '@/shared/motion/presets';

/**
 * The real cover on top of the generated one. Nothing shows until the image
 * has loaded, so a slow or missing cover never flashes.
 *
 * Across the site the cover is simply there, with no transition. Only the
 * Sugerir preview passes `reveal`: while the member types, the cover is the
 * generated one, and when they pick a book its real cover swings open from
 * the spine like a book, with a light sheen crossing it once. With reduced
 * motion, the reveal is a plain fade.
 */
export function RealCover({ src, onFail, reveal = false }: { src: string; onFail: () => void; reveal?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  if (!reveal) {
    return (
      <img
        src={src}
        alt=""
        aria-hidden
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={onFail}
        className={loaded ? 'absolute inset-0 size-full object-cover' : 'absolute inset-0 size-full object-cover invisible'}
      />
    );
  }
  return (
    <span className="absolute inset-0 [perspective:700px]" aria-hidden>
      <motion.img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={onFail}
        initial="closed"
        animate={loaded ? 'open' : 'closed'}
        variants={{
          closed: { rotateY: -100, opacity: 0, scale: 0.97 },
          open: { rotateY: 0, opacity: 1, scale: 1 },
        }}
        transition={{ type: 'spring', stiffness: 110, damping: 17, mass: 0.9, opacity: { duration: 0.2 } }}
        style={{ transformOrigin: 'left center', backfaceVisibility: 'hidden' }}
        className="size-full object-cover"
      />
      {loaded && (
        <>
          {/* spine, like the generated cover */}
          <span className="absolute inset-y-0 left-0 w-[6%] bg-gradient-to-r from-black/35 to-transparent" />
          <motion.span
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(105deg,transparent_35%,rgb(255_255_255/0.38)_50%,transparent_65%)]"
            initial={{ x: '-130%' }}
            animate={{ x: '130%' }}
            transition={{ delay: 0.45, duration: 0.9, ease }}
          />
        </>
      )}
    </span>
  );
}
