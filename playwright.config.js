import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e', timeout: 130_000, workers: 1, reporter: 'list',
  use: {
    baseURL: 'http://localhost:4100', trace: 'retain-on-failure', serviceWorkers: 'allow',
    // Uses the installed Edge (or set PW_CHANNEL=chrome), so no browser download is needed.
    channel: process.env.PW_CHANNEL ?? 'msedge', timezoneId: 'Asia/Kolkata', viewport: { width: 1280, height: 850 },
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.js/ },
    { name: 'app', testMatch: /\.spec\.js/, dependencies: ['setup'], use: { storageState: 'test-results/.auth.json' } },
  ],
  outputDir: 'test-results/output',
  webServer: { command: 'node e2e/server.js', url: 'http://localhost:4100/api/health', timeout: 90_000 },
});
