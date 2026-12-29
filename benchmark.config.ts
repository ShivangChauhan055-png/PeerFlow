import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: 'benchmark.spec.ts',
  outputDir: 'bench-results',
  timeout: 1800000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    channel: process.env.CHROME_CHANNEL || (process.platform === 'darwin' ? 'chrome' : undefined),
  },
  webServer: [
    {
      command: 'npm run start:signaling',
      env: {
        PORT: '3001',
        PUBLIC_WEB_URL: 'http://localhost:5173',
        ALLOWED_ORIGINS: 'http://localhost:5173',
      },
      url: 'http://localhost:3001/healthz',
    },
    {
      command: 'npm exec -w @peerflow/web -- vite preview --port 5173 --strictPort',
      url: 'http://localhost:5173',
    },
  ],
})
