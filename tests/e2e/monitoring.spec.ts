import { expect, test } from '@playwright/test'
import { LANGUAGE_KEY } from '../../src/i18n/preferences'
import { emptyMonitoringBucket } from '../../src/domain/monitoring'
import { assertNoOverflow, projectLocale, setupWorkspace, stateKey, text } from './localeFixtures'

test('monitoring separates simulated activity and preserves ticket data', async ({ page }, info) => {
  const locale = projectLocale(info)
  const dark = info.project.name.endsWith('dark')
  await page.addInitScript(({ language, key, theme }) => {
    localStorage.setItem(key, language)
    localStorage.setItem('it-helpdesk:theme', theme)
  }, { language: locale, key: LANGUAGE_KEY, theme: dark ? 'dark' : 'light' })
  await setupWorkspace(page, locale)
  const before = await page.evaluate((key) => localStorage.getItem(key), stateKey)
  const live = emptyMonitoringBucket()
  live.requests = 2; live.successes = 1; live.failures = 1; live.durationMs = 2200
  live.providers.ollama = 2
  live.providerStats.ollama = { successes: 1, failures: 1, durationMs: 2200 }
  live.retrieval.retrieved = 1
  live.feedback.accepted = 1; live.feedback.categoryCorrections = 1
  live.feedbackByProvider.ollama.accepted = 1; live.feedbackByProvider.ollama.categoryCorrections = 1
  const demo = emptyMonitoringBucket()
  demo.requests = 1; demo.successes = 1; demo.providers.demo = 1
  demo.providerStats.demo.successes = 1; demo.retrieval['not-applicable'] = 1
  await page.route('**/api/monitoring', (route) => route.fulfill({ status: 200, json: { kind: 'helpdesk-ai-monitoring', schemaVersion: 1, live, demo } }))
  await page.goto('/monitoring')
  await expect(page.getByRole('heading', { name: text(locale, 'monitoring.title') })).toBeVisible()
  await expect(page.getByText(text(locale, 'monitoring.simulated'), { exact: true })).toBeVisible()
  await expect(page.getByText(text(locale, 'monitoring.real'), { exact: true }).first()).toBeVisible()
  await expect(page.locator('.stats-grid .stat-value').first()).toHaveText('2')
  await page.getByRole('button', { name: text(locale, 'monitoring.demo') }).click()
  await expect(page.locator('.stats-grid .stat-value').first()).toHaveText('1')
  await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr')
  await assertNoOverflow(page)
  await page.screenshot({ path: info.outputPath('monitoring.png'), fullPage: true, animations: 'disabled' })
  expect(await page.evaluate((key) => localStorage.getItem(key), stateKey)).toBe(before)
})

test('review corrections and rejection send metadata only after explicit actions', async ({ page }, info) => {
  const locale = projectLocale(info)
  const dark = info.project.name.endsWith('dark')
  await page.addInitScript(({ language, key, theme }) => {
    localStorage.setItem(key, language)
    localStorage.setItem('it-helpdesk:theme', theme)
  }, { language: locale, key: LANGUAGE_KEY, theme: dark ? 'dark' : 'light' })
  const events: Record<string, unknown>[] = []
  await page.route('**/api/monitoring/feedback', async (route) => {
    events.push(route.request().postDataJSON() as Record<string, unknown>)
    await route.fulfill({ status: 200, json: { status: 'recorded', duplicate: false } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: text(locale, 'workspace.tryDemo'), exact: true }).click()
  const before = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), stateKey)
  const ticket = before.demoTickets[0] as { id: string; priority: 'low' | 'medium' | 'high' }
  const suggested = ticket.priority === 'high' ? 'medium' : 'high'
  const corrected = (['low', 'medium', 'high'] as const).find((value) => value !== ticket.priority && value !== suggested)!
  await page.goto(`/tickets/${ticket.id}`)
  await page.getByRole('button', { name: text(locale, 'ai.analyze'), exact: true }).click()
  await expect(page.getByText(text(locale, 'ai.simulated'), { exact: true })).toBeVisible()
  await page.locator('.ai-recommendations input').first().check()
  await page.getByRole('combobox', { name: text(locale, 'monitoring.priorityCorrection') }).selectOption(corrected)
  await page.locator('.ai-approval input').check()
  await page.getByRole('button', { name: text(locale, 'ai.apply'), exact: true }).click()
  await expect.poll(() => events.length).toBe(1)
  expect(events[0]).toMatchObject({ dataset: 'demo', provider: 'demo', decision: 'accepted', priorityCorrected: true, categoryCorrected: false })
  expect(Object.keys(events[0]!)).toEqual(expect.arrayContaining(['eventId', 'dataset', 'provider', 'decision', 'priorityCorrected', 'categoryCorrected']))
  const afterApply = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), stateKey)
  expect(afterApply.demoTickets[0].priority).toBe(corrected)
  expect(afterApply.tickets).toEqual(before.tickets)
  await page.getByRole('button', { name: text(locale, 'ai.retry'), exact: true }).click()
  await expect(page.getByRole('button', { name: text(locale, 'monitoring.reject') })).toBeVisible()
  await page.getByRole('button', { name: text(locale, 'monitoring.reject') }).click()
  await expect.poll(() => events.length).toBe(2)
  expect(events[1]).toMatchObject({ dataset: 'demo', provider: 'demo', decision: 'rejected', priorityCorrected: false, categoryCorrected: false })
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), stateKey)).toEqual(afterApply)
  await assertNoOverflow(page)
})

test('a static HTML feedback fallback does not claim feedback was recorded', async ({ page }, info) => {
  const locale = projectLocale(info)
  await page.addInitScript(({ language, key }) => localStorage.setItem(key, language), { language: locale, key: LANGUAGE_KEY })
  await page.goto('/')
  await page.getByRole('button', { name: text(locale, 'workspace.tryDemo'), exact: true }).click()
  const ticketId = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').demoTickets[0].id as string, stateKey)
  await page.goto(`/tickets/${ticketId}`)
  await page.route('**/api/monitoring/feedback', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>SPA fallback</title>' }))
  await page.getByRole('button', { name: text(locale, 'ai.analyze'), exact: true }).click()
  await page.locator('.ai-recommendations input').first().check()
  await page.locator('.ai-approval input').check()
  await page.getByRole('button', { name: text(locale, 'ai.apply'), exact: true }).click()
  await expect(page.getByText(text(locale, 'ai.applied'), { exact: true })).toBeVisible()
  await expect(page.getByText(text(locale, 'monitoring.feedbackFailed'), { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: text(locale, 'monitoring.retryFeedback'), exact: true })).toBeVisible()
  expect(await page.evaluate(({ key, id }) => JSON.parse(localStorage.getItem(key) ?? '{}').demoTickets.find((item: { id: string }) => item.id === id)?.id, { key: stateKey, id: ticketId })).toBe(ticketId)
})
