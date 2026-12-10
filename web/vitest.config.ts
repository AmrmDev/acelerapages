import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';

// Unit tests: business rules mirrored in the front (schemas, dates, error
// mapping, the fake API's contract). Screens are covered by e2e/ (Playwright).
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    env: { TZ: 'UTC' }, // dates must follow America/Sao_Paulo regardless of the machine
  },
});
