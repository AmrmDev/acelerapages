import { defineConfig } from '@playwright/test';

/**
 * E2E of the front. The app runs for real (Vite, real HTTP client) and every
 * /api call is answered by an in-memory copy of the API's rules
 * (src/shared/api/mock.ts) inside the test — fresh per test, every call
 * recorded so a test can COUNT what reached the "server".
 * API_URL points at a closed port: a request that escaped the interception
 * fails loudly instead of hitting a real API.
 */
const PORT = 5174;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 2, // more Chromes than this starve the CPU and turn into timeouts, not findings
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'e2e-report' }]],
  outputDir: 'e2e-results',
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: 'chrome', // the Chrome already installed; no browser download
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 900 }, // xl: shows the side rail (streak, ballot)
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    // the production build (what goes to the VPS), served by vite preview
    command: `npx vite build && npx vite preview --port ${PORT} --strictPort --bypass-lock`,
    timeout: 120_000,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    env: { API_URL: 'http://127.0.0.1:9' },
  },
});
