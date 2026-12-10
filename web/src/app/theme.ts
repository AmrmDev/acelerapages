import { useCallback, useState } from 'react';

type Theme = 'dark' | 'light';
const KEY = 'pages.theme';

/** Dark by default; the choice is saved and applied before paint (index.html). */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  );
  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#141416' : '#f4f5f7');
    localStorage.setItem(KEY, next);
    setTheme(next);
  }, [theme]);
  return { theme, toggle };
}
