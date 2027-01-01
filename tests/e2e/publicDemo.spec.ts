import { expect, test } from '@playwright/test'
import { phase1Fixture, projectLocale, text, assertNoOverflow } from './localeFixtures'
import { directionForLocale } from '../../src/types/locale'
import { PUBLIC_DEMO_KEY } from '../../src/services/publicDemoStorage'
import { STORAGE_KEY } from '../../src/services/persistence'
import { readFile } from 'node:fs/promises'

test.beforeEach(async ({ page }, info) => {
  const working = JSON.stringify(phase1Fixture())
  await page.addInitScript(({ locale, theme, working }) => {
    localStorage.setItem('it-helpdesk:language', locale)
    localStorage.setItem('it-helpdesk:theme', theme)
    if (localStorage.getItem('it-helpdesk:state') === null) localStorage.setItem('it-helpdesk:state', working)
  }, { locale: projectLocale(info), theme: info.project.name.endsWith('dark') ? 'dark' : 'light', working })
})

test('public demo is isolated, localized, offline and responsive', async ({ page }, info) => {
  const locale = projectLocale(info)
  const apiRequests: string[] = []
  page.on('request', (request) => { if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url()) })
  await page.goto('/dashboard')
  const workingBefore = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)
  expect(JSON.parse(workingBefore ?? '{}').tickets).toHaveLength(1)
  await expect(page.locator('.stats-grid')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', locale)
  await expect(page).toHaveTitle('ResolveFlow AI')
  await expect(page.locator('.sidebar-header strong')).toHaveText('ResolveFlow AI')
  await expect(page.locator('html')).toHaveAttribute('dir', directionForLocale(locale))
  await expect(page.locator('html')).toHaveAttribute('data-theme', info.project.name.endsWith('dark') ? 'dark' : 'light')
  await expect.poll(() => page.evaluate((key) => JSON.parse(sessionStorage.getItem(key) ?? '{}').demoTickets?.length, PUBLIC_DEMO_KEY)).toBe(20)
  expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe(workingBefore)
  await expect(page.locator('.data-mode-switch')).toHaveCount(0)
  await assertNoOverflow(page)

  await page.goto('/tickets')
  await expect(page.locator('.ticket-mobile-card')).toHaveCount(20)
  const firstId = await page.evaluate((key) => JSON.parse(sessionStorage.getItem(key) ?? '{}').demoTickets?.[0]?.id, PUBLIC_DEMO_KEY) as string
  await page.goto(`/tickets/${firstId}`)
  await expect(page.locator('.ai-privacy')).toHaveText(text(locale, 'ai.publicPrivacy'))
  await expect(page.locator('.ai-privacy')).not.toContainText(text(locale, 'ai.privacy'))
  await page.getByRole('button', { name: text(locale, 'ai.analyze'), exact: true }).click()
  await expect(page.locator('.ai-source-demo')).toBeVisible()
  await expect(page.getByText(text(locale, 'ai.notSent'))).toBeVisible()
  await page.goto('/data?view=import')
  await expect(page.getByRole('tab')).toHaveCount(2)
  await expect(page.getByRole('tab', { name: text(locale, 'data.export') })).toHaveAttribute('aria-selected', 'true')
  await page.goto('/monitoring')
  await expect(page).toHaveURL('/dashboard')
  await page.goto('/knowledge')
  await expect(page).toHaveURL('/dashboard')
  await page.reload()
  expect(await page.evaluate((key) => JSON.parse(sessionStorage.getItem(key) ?? '{}').demoTickets?.length, PUBLIC_DEMO_KEY)).toBe(20)
  expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe(workingBefore)
  expect(apiRequests).toEqual([])
  await page.screenshot({ path: info.outputPath('public-demo-dashboard.png'), fullPage: true })
})

test('public reset and downloads contain only demonstration records', async ({ page }, info) => {
  const locale = projectLocale(info)
  await page.goto('/settings')
  const workingBefore = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)
  await expect(page.locator('.workspace-settings')).toHaveCount(0)
  await expect(page.locator('.catalog-manager')).toHaveCount(0)
  const before = await page.evaluate((key) => sessionStorage.getItem(key), PUBLIC_DEMO_KEY)
  await page.getByRole('button', { name: text(locale, 'settings.resetDemo'), exact: true }).click()
  await page.getByTestId('confirm-action').click()
  await expect(page.getByText(text(locale, 'settings.demoSaved'))).toBeVisible()
  const after = await page.evaluate((key) => JSON.parse(sessionStorage.getItem(key) ?? '{}'), PUBLIC_DEMO_KEY) as { tickets: unknown[]; demoTickets: unknown[] }
  expect(after.tickets).toEqual([])
  expect(after.demoTickets).toHaveLength(20)
  expect(JSON.stringify(after)).not.toBe(before)
  await page.goto('/data?view=backup')
  await expect(page.getByRole('tab')).toHaveCount(2)
  await expect(page.locator('.data-section')).toHaveCount(0)
  const backupDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: text(locale, 'data.backupDownload') }).click()
  const backupPath = await (await backupDownload).path()
  if (!backupPath) throw new Error('backup_download_missing')
  const backup = JSON.parse(await readFile(backupPath, 'utf8')) as { data: { tickets: unknown[]; demoTickets: unknown[] } }
  expect(backup.data.tickets).toEqual([])
  expect(backup.data.demoTickets).toHaveLength(20)
  await page.getByRole('tab', { name: text(locale, 'data.export') }).click()
  await page.getByRole('button', { name: text(locale, 'data.export') }).click()
  await page.getByRole('button', { name: text(locale, 'data.preview') }).click()
  const exportDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: text(locale, 'data.download') }).click()
  const exportPath = await (await exportDownload).path()
  if (!exportPath) throw new Error('export_download_missing')
  const exported = JSON.parse(await readFile(exportPath, 'utf8')) as { dataset: string; tickets: { origin: string }[] }
  expect(exported.dataset).toBe('demo')
  expect(exported.tickets).toHaveLength(20)
  expect(exported.tickets.every((ticket) => ticket.origin === 'demo')).toBe(true)
  expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe(workingBefore)
})
