import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:4193';
export default defineConfig({
  testDir: '.',
  testMatch: 'accounts.spec.ts',
  outputDir: '../../node_modules/.cache/auth-test-results',
  use: { baseURL: origin, channel: process.env.AUTH_TEST_BROWSER || undefined },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4193',
    cwd: '../..',
    url: origin,
    env: {
      VITE_APP_URL: origin,
      VITE_SUPABASE_URL: 'http://127.0.0.1:4184',
      VITE_SUPABASE_ANON_KEY: 'local-browser-test',
    },
  },
});
