import { expect, test } from '@playwright/test'
import { LANGUAGE_KEY } from '../../src/i18n/preferences'
import { assertNoOverflow, baseURL, seedPhase1, stateKey, text } from './localeFixtures'

test('saved preference takes precedence over the browser language', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'fr-FR' })
  try {
    const page = await context.newPage()
    await page.addInitScript((key) => localStorage.setItem(key, 'ar'), LANGUAGE_KEY)
    await page.goto(`${baseURL}/dashboard`)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByTestId('language-selector')).toHaveValue('ar')
  } finally { await context.close() }
})

test('regional browser languages resolve without creating a preference', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'fr-CA' })
  try {
    const page = await context.newPage()
    await page.goto(`${baseURL}/dashboard`)
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    expect(await page.evaluate((key) => localStorage.getItem(key), LANGUAGE_KEY)).toBeNull()
  } finally { await context.close() }
})

test('unsupported saved values use the first supported browser language', async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, 'de')
    Object.defineProperty(navigator, 'languages', { get: () => ['ja-JP', 'ar-EG', 'fr-FR'] })
  }, LANGUAGE_KEY)
  await page.goto('/dashboard')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  expect(await page.evaluate((key) => localStorage.getItem(key), LANGUAGE_KEY)).toBe('de')
})

test('English is the documented fallback when no language is supported', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', { get: () => ['de-DE', 'ja-JP'] })
  })
  await page.goto('/dashboard')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { name: text('en', 'workspace.setupTitle'), exact: true })).toBeVisible()
  expect(await page.evaluate((key) => localStorage.getItem(key), LANGUAGE_KEY)).toBeNull()
})

test('explicit language selection persists through reload without touching Phase 1 records', async ({ page }) => {
  const { raw } = await seedPhase1(page)
  await page.goto('/dashboard')
  await page.getByTestId('language-selector').selectOption('fr')
  await page.reload()
  await expect(page.getByTestId('language-selector')).toHaveValue('fr')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  expect(await page.evaluate((key) => localStorage.getItem(key), stateKey)).toBe(raw)
})

test('denied browser storage still allows a localized session', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'fr-FR' })
  try {
    const page = await context.newPage()
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get: () => { throw new DOMException('Controlled denial', 'SecurityError') } })
    })
    await page.goto(`${baseURL}/dashboard`)
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    await expect(page.getByRole('alert')).toContainText(text('fr', 'storage.unavailable'))
    await page.getByTestId('language-selector').selectOption('ar')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('alert').filter({ hasText: text('ar', 'language.saveFailed') })).toBeVisible()
    await expect(page.getByRole('alert').filter({ hasText: text('ar', 'storage.unavailable') })).toBeVisible()
  } finally { await context.close() }
})

test('cross-tab language changes do not trigger ticket conflicts or writes', async ({ page, context }) => {
  const { raw } = await seedPhase1(page)
  await page.goto('/dashboard')
  const second = await context.newPage()
  try {
    await second.goto('/dashboard')
    await page.getByTestId('language-selector').selectOption('ar')
    await expect(second.getByTestId('language-selector')).toHaveValue('ar')
    await expect(second.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(second.getByRole('alert')).toHaveCount(0)
    expect(await second.evaluate((key) => localStorage.getItem(key), stateKey)).toBe(raw)
  } finally { await second.close() }
})

test('displayed UTC dates do not depend on the browser timezone', async ({ browser }) => {
  const displayed: string[] = []
  for (const timezoneId of ['Pacific/Honolulu', 'Asia/Tokyo']) {
    const context = await browser.newContext({ locale: 'fr-FR', timezoneId })
    try {
      const page = await context.newPage()
      const { data } = await seedPhase1(page)
      const ticket = data.tickets[0]
      if (!ticket) throw new Error('invalid_fixture')
      await page.goto(`${baseURL}/tickets/${ticket.id}`)
      displayed.push(await page.locator(`time[datetime="${ticket.createdAt}"]`).first().innerText())
    } finally { await context.close() }
  }
  expect(displayed[0]).toBe(displayed[1])
  expect(displayed[0]).toContain('09:20')
  expect(displayed[0]).toContain('UTC')
})

test('long Russian and French workspace names fit at 320 pixels', async ({ browser }, info) => {
  for (const locale of ['ru', 'fr'] as const) {
    const context = await browser.newContext({ locale, viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true })
    try {
      const page = await context.newPage()
      await seedPhase1(page)
      await page.goto(`${baseURL}/settings`)
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      await assertNoOverflow(page)
      await page.screenshot({ path: info.outputPath(`narrow-${locale}.png`), fullPage: true })
    } finally { await context.close() }
  }
})
