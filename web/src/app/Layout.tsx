import type { ComponentType } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { NavLink, useLocation, useOutlet } from 'react-router';
import { USE_MOCKS } from '@/shared/api/client';
import { cn } from '@/shared/lib/cn';
import { page, spring } from '@/shared/motion/presets';
import { isoWeek, localWeekday, weekLabel } from '@/shared/lib/time';
import { Avatar, Button, IconBook, IconHome, IconLogout, IconShield, IconMoon, IconSparkles, IconSun, IconUser, Logo, PoweredBy } from '@/shared/ui';
import { startDiscordLogin, useAuth } from '@/modules/auth';
import { BookOfTheWeekCard, TopSuggestions } from '@/modules/books';
import { useMe } from '@/modules/profile';
import { MyStreakChip, StreakCard } from '@/modules/streak';
import { useTheme } from './theme';
import { HoverCard } from '@/shared/motion/HoverCard';

type Icon = ComponentType<{ size?: number; className?: string }>;

const nav: {
  to: string;
  label: string;
  icon: Icon;
  end?: boolean;
  auth: boolean;
}[] = [
  { to: '/', label: 'Feed', icon: IconHome, end: true, auth: true },
  {
    to: '/livro-da-semana',
    label: 'Livro da semana',
    icon: IconBook,
    auth: false,
  },
  { to: '/sugerir', label: 'Sugerir', icon: IconSparkles, auth: true },
  { to: '/me', label: 'Perfil', icon: IconUser, auth: true },
];

// Only for role "admin" (GET /me); the route itself is guarded too.
const adminItem: (typeof nav)[number] = { to: '/admin', label: 'Admin', icon: IconShield, auth: true };

function ThemeButton({ className, showLabel }: { className?: string; showLabel?: boolean }) {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  return (
    <motion.button
      onClick={toggle}
      initial="rest"
      animate="rest"
      whileHover="hover"
      whileTap={{ scale: 0.92 }}
      className={cn('flex items-center gap-3 rounded-full text-sm text-muted transition-colors hover:text-fg', className)}
      aria-label="Alternar tema"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ rotate: -90, scale: 0.5, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          exit={{ rotate: 90, scale: 0.5, opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {dark ? <IconSun size={18} /> : <IconMoon size={18} />}
        </motion.span>
      </AnimatePresence>
      {showLabel && (dark ? 'Tema claro' : 'Tema escuro')}
    </motion.button>
  );
}

/** Where we are in the ISO week (America/Sao_Paulo): Monday → Sunday. */
function WeekCard() {
  const day = localWeekday();
  const names = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
  return (
    <HoverCard tilt={4} className="mt-8 rounded-3xl bg-[#1d6ae5] p-4 text-white shadow-card">
      <p className="text-[13px] font-semibold capitalize">{weekLabel(isoWeek())}</p>
      <p className="text-[12px] text-white/90">
        {day === 7 ? 'Último dia para votar nesta semana' : `${7 - day} ${7 - day === 1 ? 'dia' : 'dias'} até domingo`}
      </p>
      <div className="mt-3 flex justify-between">
        {names.map((n, i) => {
          const past = i + 1 < day;
          const today = i + 1 === day;
          return (
            <span key={i} className="flex flex-col items-center gap-1">
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 400,
                  damping: 15,
                  delay: 0.3 + i * 0.04,
                }}
                className={cn('size-2 rounded-full', today ? 'bg-white ring-4 ring-white/30' : past ? 'bg-white/70' : 'bg-white/25')}
              />
              <span className={cn('text-[10px] font-medium', today ? 'text-white' : 'text-white/80')}>{n}</span>
            </span>
          );
        })}
      </div>
    </HoverCard>
  );
}

/**
 * App shell: quiet side nav (desktop), content with route transitions, a
 * side rail with streak and book of the week (wide screens), and a floating
 * tab bar on mobile. The active nav pill slides between items.
 */
export function Layout() {
  const { isAuthenticated, signOut } = useAuth();
  const { data: me } = useMe(isAuthenticated);
  const location = useLocation();
  const outlet = useOutlet();
  const items = [...nav.filter((n) => isAuthenticated || !n.auth), ...(me?.user.role === 'admin' ? [adminItem] : [])];

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1280px] gap-10 px-4 pb-28 pt-6 sm:px-6 lg:pb-8">
      {/* desktop sidebar */}
      <aside className="sticky top-6 hidden h-[calc(100dvh-3rem)] w-56 shrink-0 flex-col lg:flex">
        <Logo className="px-3 text-2xl" />
        <nav className="mt-10 flex flex-col gap-1">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="relative block">
              {({ isActive }) => (
                <motion.span
                  initial="rest"
                  animate="rest"
                  whileHover="hover"
                  whileTap={{ scale: 0.97 }}
                  className={cn(
                    'relative flex h-11 items-center gap-3 rounded-full px-4 text-[15px] font-medium transition-colors',
                    isActive ? 'text-bg' : 'text-muted hover:text-fg',
                  )}
                >
                  {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-fg" transition={spring} />}
                  <span className="relative">
                    <Icon size={19} />
                  </span>
                  <span className="relative">{label}</span>
                </motion.span>
              )}
            </NavLink>
          ))}
        </nav>

        <WeekCard />

        <div className="mt-auto flex flex-col gap-2">
          {USE_MOCKS && <p className="px-4 text-[11px] leading-snug text-muted">Modo demonstração · dados de exemplo</p>}
          <ThemeButton showLabel className="h-10 px-4" />
          {isAuthenticated && me ? (
            <div className="mt-2 flex items-center gap-3 rounded-full p-1.5 pr-2 transition-colors hover:bg-surface">
              <Avatar name={me.user.name} src={me.user.photo_url} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{me.user.name}</p>
                <p className="truncate text-[12px] text-muted">@{me.user.discord_username}</p>
              </div>
              <motion.button
                onClick={signOut}
                initial="rest"
                animate="rest"
                whileHover="hover"
                className="rounded-full p-2 text-muted hover:text-fg"
                aria-label="Sair"
              >
                <IconLogout size={17} />
              </motion.button>
            </div>
          ) : (
            !isAuthenticated && <Button onClick={() => startDiscordLogin(location.pathname)}>Entrar com Discord</Button>
          )}
        </div>
      </aside>

      {/* content */}
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <header className="flex items-center justify-between lg:hidden">
          <Logo className="text-2xl" />
          <div className="flex items-center gap-2">
            {isAuthenticated && <MyStreakChip />}
            <ThemeButton className="size-9 justify-center bg-surface" />
          </div>
        </header>
        <AnimatePresence mode="wait" initial={false}>
          <motion.main key={location.pathname} variants={page} initial="initial" animate="enter" exit="exit" className="min-w-0">
            {outlet}
          </motion.main>
        </AnimatePresence>
      </div>

      {/* right rail */}
      {isAuthenticated && (
        <aside className="sticky top-6 hidden h-fit w-80 shrink-0 flex-col gap-4 xl:flex">
          <StreakCard />
          {location.pathname !== '/' && <BookOfTheWeekCard />}
          {location.pathname !== '/livro-da-semana' && <TopSuggestions />}
          <PoweredBy className="self-end" />
        </aside>
      )}

      {/* mobile tab bar */}
      <nav className="fixed inset-x-4 bottom-4 z-20 mx-auto flex max-w-md justify-around rounded-full bg-surface/90 p-1.5 shadow-pop backdrop-blur-xl lg:hidden">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} aria-label={label} className="relative flex-1">
            {({ isActive }) => (
              <motion.span
                initial="rest"
                animate="rest"
                whileTap="hover"
                className={cn('relative flex h-11 items-center justify-center rounded-full transition-colors', isActive ? 'text-bg' : 'text-muted')}
              >
                {isActive && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-full bg-fg" transition={spring} />}
                <span className="relative">
                  <Icon size={21} />
                </span>
              </motion.span>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
