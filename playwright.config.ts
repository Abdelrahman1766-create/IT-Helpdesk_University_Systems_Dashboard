import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5186',
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'msedge',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop-light', testMatch: 'workspace.spec.ts', use: { viewport: { width: 1440, height: 1000 } } },
    { name: 'desktop-dark', testMatch: 'workspace.spec.ts', use: { viewport: { width: 1440, height: 1000 } } },
    { name: 'mobile-light', testMatch: 'workspace.spec.ts', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: 'mobile-dark', testMatch: 'workspace.spec.ts', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    ...(['en', 'ar', 'ru', 'fr'] as const).flatMap((language) =>
      (['desktop', 'mobile'] as const).flatMap((screen) =>
        (['light', 'dark'] as const).map((theme) => ({
          name: `${language}-${screen}-${theme}`,
          testMatch: ['localization.spec.ts', 'visual.spec.ts', 'dataManagement.spec.ts', 'ai.spec.ts', 'automation.spec.ts', 'knowledge.spec.ts', 'monitoring.spec.ts'],
          metadata: { language, screen, theme },
          use: {
            viewport: screen === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
            isMobile: screen === 'mobile', hasTouch: screen === 'mobile',
          },
        })),
      ),
    ),
    { name: 'language-preferences', testMatch: 'preferences.spec.ts', use: { viewport: { width: 1280, height: 900 } } },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : [
    { command: 'node node_modules/tsx/dist/cli.mjs server/index.ts', url: 'http://127.0.0.1:8787/api/ai/health', env: { AI_PROVIDER: 'demo' }, reuseExistingServer: !process.env.CI, timeout: 60000 },
    { command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5186 --strictPort', url: 'http://127.0.0.1:5186', reuseExistingServer: !process.env.CI, timeout: 60000 },
  ],
})
