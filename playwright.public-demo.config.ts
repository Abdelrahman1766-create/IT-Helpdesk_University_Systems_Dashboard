import { defineConfig } from '@playwright/test'

const baseURL = process.env.PLAYWRIGHT_PUBLIC_DEMO_BASE_URL ?? 'http://127.0.0.1:5187'

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: 'publicDemo.spec.ts',
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHANNEL ?? 'msedge', headless: true,
    trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: (['en', 'ar', 'ru', 'fr'] as const).flatMap((language) =>
    (['desktop', 'mobile'] as const).flatMap((screen) =>
      (['light', 'dark'] as const).map((theme) => ({
        name: `${language}-${screen}-${theme}`,
        metadata: { language, screen, theme },
        use: { viewport: screen === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
          isMobile: screen === 'mobile', hasTouch: screen === 'mobile' },
      })),
    )),
  webServer: process.env.PLAYWRIGHT_PUBLIC_DEMO_BASE_URL ? undefined : {
    command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5187 --strictPort',
    url: baseURL, reuseExistingServer: !process.env.CI, timeout: 60000,
  },
})
