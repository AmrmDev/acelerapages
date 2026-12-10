import { motion } from 'motion/react';
import { Link } from 'react-router';
import { Button, IconHome } from '@/shared/ui';
import { BookCover } from '@/modules/books';

/** Unknown route: a lost book, not a silent redirect. */
export function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-6 text-center">
      <motion.div
        initial={{ y: -40, rotate: -25, opacity: 0 }}
        animate={{ y: 0, rotate: [-25, 8, -4, 0], opacity: 1 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      >
        <BookCover title="Página 404" author="Autor desconhecido" size="md" lookup={false} />
      </motion.div>
      <div>
        <h1 className="text-5xl font-bold tracking-tighter">Essa página não existe.</h1>
        <p className="mt-2 text-muted">Talvez ela tenha sido arrancada do livro.</p>
      </div>
      <Link to="/" tabIndex={-1}>
        <Button>
          <IconHome size={17} /> Voltar para o feed
        </Button>
      </Link>
    </main>
  );
}
