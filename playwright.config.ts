import { defineConfig } from '@playwright/test'
export default defineConfig({
  testIgnore: 'benchmark.spec.ts',
  testDir: 'tests/e2e',
  timeout: 30000,
  expect: { timeout: 10000 },
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    channel: process.env.CHROME_CHANNEL || (process.platform === 'darwin' ? 'chrome' : undefined),
    actionTimeout: 7000,
    screenshot: 'only-on-failure',
  },
  webServer: { command: 'npm run dev', url: 'http://localhost:5173', timeout: 60000 },
})
