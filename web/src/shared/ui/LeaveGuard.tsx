import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useBlocker } from 'react-router';
import { Button } from './Button';

/**
 * Error prevention (Nielsen #5): leaving a page with unsent work asks first,
 * both for in-app navigation and for closing/reloading the tab.
 */
export function LeaveGuard({ when, message }: { when: boolean; message: string }) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => when && currentLocation.pathname !== nextLocation.pathname);

  useEffect(() => {
    if (!when) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [when]);

  const open = blocker.state === 'blocked';
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="alertdialog"
          aria-modal="false"
          aria-labelledby="leave-title"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md flex-col gap-3 rounded-3xl bg-surface p-5 shadow-pop lg:bottom-8"
          onKeyDown={(e) => e.key === 'Escape' && blocker.reset?.()}
        >
          <p id="leave-title" className="font-semibold">
            Sair sem terminar?
          </p>
          <p className="text-sm text-muted">{message}</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => blocker.proceed?.()}>
              Sair e descartar
            </Button>
            <Button variant="accent" autoFocus onClick={() => blocker.reset?.()}>
              Continuar editando
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
