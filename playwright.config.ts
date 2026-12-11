import { defineConfig } from '@playwright/test'
const externalUrl = process.env.PAINT_TEST_URL
const pages = !!process.env.PAINT_TEST_PAGES
const baseURL = externalUrl || 'http://127.0.0.1:4173/' + (pages ? 'paint-mixer/' : '')

export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.ts',
  workers: 1,
  retries: 0,
  use: {
    baseURL,
    viewport: { width: 1440, height: 960 },
    launchOptions: {
      executablePath: process.env.PAINT_CHROMIUM || undefined,
      args: ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: externalUrl
    ? undefined
    : {
        command: 'npm run preview -- --port 4173 --strictPort' + (pages ? ' --mode pages' : ''),
        url: baseURL,
        reuseExistingServer: false,
      },
})
