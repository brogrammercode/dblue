import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:5173', trace: 'retain-on-failure' },
  projects: process.platform === 'win32' ? [
    { name: 'chrome', use: { channel: 'chrome' } },
    { name: 'edge', use: { channel: 'msedge' } },
    { name: 'compact', use: { channel: 'chrome', viewport: { width: 390, height: 844 }, hasTouch: true } },
  ] : [
    { name: 'chromium' },
    { name: 'compact', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
  webServer: [
    { command: 'node scripts/run-api.cjs --test', url: 'http://localhost:3000/api/v1/health', reuseExistingServer: false },
    { command: 'pnpm --filter @dblue/web dev --host localhost', url: 'http://localhost:5173', reuseExistingServer: false },
    { command: 'pnpm --filter @dblue/admin dev --host localhost', url: 'http://localhost:5174', reuseExistingServer: false },
  ],
});
