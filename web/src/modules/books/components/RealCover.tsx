import { useState } from 'react';
import { motion } from 'motion/react';
import { ease } from '@/shared/motion/presets';

/**
 * The real cover arriving on top of the generated one: it swings open from
 * the spine like a book cover, settles on a soft spring, and a light sheen
 * crosses it once. Nothing shows until the image has loaded, so a slow or
 * missing cover never flashes. With reduced motion, it only fades in.
 */
export function RealCover({ src, onFail }: { src: string; onFail: () => void }) {
  const [loaded, setLoaded] = useState(false);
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
