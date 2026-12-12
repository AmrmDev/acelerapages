import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The browser only ever talks to /api on the front's own origin, so the Go
// API needs no CORS. In dev, Vite forwards /api/* to the API; in production
// the VPS reverse proxy (nginx/Caddy) does the same.
export default defineConfig(({ mode }) => {
  // Issue #48: VITE_USE_MOCKS answers every request with an in-memory
  // fake API that ships a fixed demo token and a demo admin user. It is
  // only for local development (`npm run dev:mock`, mode "mock"). If it
  // ever leaks into a production build — e.g. set by mistake in the
  // Vercel env vars — every visitor would get the demo admin account
  // without Discord. Fail the build instead of shipping that.
  if (mode === 'production' && process.env.VITE_USE_MOCKS === 'true') {
    throw new Error(
      'VITE_USE_MOCKS=true must never be set for production builds: the mock API serves fake data and a demo admin account. Unset it (or use `npm run dev:mock` locally).',
    );
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: process.env.API_URL ?? 'http://localhost:8080',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ''),
        },
      },
    },
  };
});
