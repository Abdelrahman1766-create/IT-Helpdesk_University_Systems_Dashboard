import { expect, test } from '@playwright/test'
import { LANGUAGE_KEY } from '../../src/i18n/preferences'
import { projectLocale, stateKey, text } from './localeFixtures'

test.beforeEach(async ({ page }, info) => {
  await page.addInitScript(({ locale, dark, key }) => {
    localStorage.setItem(key, locale)
    localStorage.setItem('it-helpdesk:theme', dark ? 'dark' : 'light')
  }, { locale: projectLocale(info), dark: info.project.name.endsWith('dark'), key: LANGUAGE_KEY })
})

test('AI demo analysis requires explicit review before any ticket change', async ({ page }, info) => {
  test.setTimeout(90000)
  const locale = projectLocale(info)
  await page.goto('/')
  await page.getByRole('button', { name: text(locale, 'workspace.tryDemo'), exact: true }).click()
  await expect(page).toHaveURL('/dashboard')
  await expect(page.locator('.stats-grid')).toBeVisible()
  const before = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), stateKey)
  const ticket = before.demoTickets[0] as { id: string; priority: string; notes: unknown[] }
  await page.goto(`/tickets/${ticket.id}`)
  await page.getByRole('button', { name: text(locale, 'ai.analyze'), exact: true }).click()
  await expect(page.getByText(text(locale, 'ai.simulated'), { exact: true })).toBeVisible()
  await expect(page.getByText(text(locale, 'ai.notSent'), { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  const afterAnalysis = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), stateKey)
  expect(afterAnalysis).toEqual(before)
  const apply = page.getByRole('button', { name: text(locale, 'ai.apply'), exact: true })
  await expect(apply).toBeDisabled()
  await page.locator('.ai-recommendations input').first().check()
  await expect(apply).toBeDisabled()
  await page.locator('.ai-approval input').check()
  await expect(apply).toBeEnabled()
  await apply.click()
  await expect(page.getByText(text(locale, 'ai.applied'), { exact: true })).toBeVisible()
  await expect(page.getByText(text(locale, 'ai.stale'), { exact: true })).toHaveCount(0)
  const afterApproval = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), stateKey)
  expect(afterApproval.demoTickets[0].priority).not.toBe(ticket.priority)
  expect(afterApproval.demoTickets[0].notes).toEqual(ticket.notes)
  expect(afterApproval.tickets).toEqual(before.tickets)
  await page.reload()
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').demoTickets[0].priority, stateKey)).toBe(afterApproval.demoTickets[0].priority)
})

test('AI analysis shows a retryable error when its service is offline', async ({ page }, info) => {
  const locale = projectLocale(info)
  await page.goto('/')
  await page.getByRole('button', { name: text(locale, 'workspace.tryDemo'), exact: true }).click()
  await expect(page).toHaveURL('/dashboard')
  const ticketId = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').demoTickets[0].id as string, stateKey)
  await page.goto(`/tickets/${ticketId}`)
  const original = await page.evaluate((key) => localStorage.getItem(key), stateKey)
  await page.route('**/api/ai/analyze', (route) => route.abort())
  await page.getByRole('button', { name: text(locale, 'ai.analyze'), exact: true }).click()
  await expect(page.locator('.ai-error')).toBeVisible()
  await expect(page.locator('.ai-error button')).toHaveText(text(locale, 'ai.retry'))
  expect(await page.evaluate((key) => localStorage.getItem(key), stateKey)).toBe(original)
})

test('a static SPA HTML fallback is reported as unavailable AI, never as analysis', async ({ page }, info) => {
  const locale = projectLocale(info)
  await page.goto('/')
  await page.getByRole('button', { name: text(locale, 'workspace.tryDemo'), exact: true }).click()
  const ticketId = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').demoTickets[0].id as string, stateKey)
  await page.goto(`/tickets/${ticketId}`)
  const original = await page.evaluate((key) => localStorage.getItem(key), stateKey)
  await page.route('**/api/ai/analyze', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>SPA fallback</title>' }))
  await page.getByRole('button', { name: text(locale, 'ai.analyze'), exact: true }).click()
  await expect(page.getByRole('alert')).toContainText(text(locale, 'ai.unavailable'))
  await expect(page.locator('.ai-result')).toHaveCount(0)
  expect(await page.evaluate((key) => localStorage.getItem(key), stateKey)).toBe(original)
})

test('AI review explains a withheld category without changing the ticket', async ({ page }, info) => {
  const locale = projectLocale(info)
  await page.goto('/')
  await page.getByRole('button', { name: text(locale, 'workspace.tryDemo'), exact: true }).click()
  await expect(page).toHaveURL('/dashboard')
  const ticketId = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').demoTickets[0].id as string, stateKey)
  await page.goto(`/tickets/${ticketId}`)
  const original = await page.evaluate((key) => localStorage.getItem(key), stateKey)
  await page.route('**/api/ai/analyze', (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({
      kind: 'helpdesk-ai-ticket-analysis', schemaVersion: 1, mode: 'ollama', model: 'qwen3:1.7b',
      analysis: { summary: 'Insufficient evidence.', suggestedSolution: 'Ask for the exact error.',
        suggestedResponse: 'We will review the details.', explanation: 'Several causes remain plausible.',
        confidence: 0.6, humanReviewRequired: true },
    }),
  }))
  await page.getByRole('button', { name: text(locale, 'ai.analyze'), exact: true }).click()
  await expect(page.getByText(text(locale, 'ai.noCategory'), { exact: true })).toBeVisible()
  await expect(page.locator('.ai-recommendations input')).toHaveCount(0)
  await expect(page.getByRole('button', { name: text(locale, 'ai.apply'), exact: true })).toBeDisabled()
  expect(await page.evaluate((key) => localStorage.getItem(key), stateKey)).toBe(original)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
