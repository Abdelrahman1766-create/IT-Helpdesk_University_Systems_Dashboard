import { expect, test } from '@playwright/test'
import { LANGUAGE_KEY } from '../../src/i18n/preferences'
import type { AiInput } from '../../src/domain/aiContract'
import { phase1Fixture, projectLocale, setupWorkspace, stateKey, text } from './localeFixtures'

test.beforeEach(async ({ page }, info) => {
  await page.addInitScript(({ locale, dark, key }) => {
    localStorage.setItem(key, locale)
    localStorage.setItem('it-helpdesk:theme', dark ? 'dark' : 'light')
  }, { locale: projectLocale(info), dark: info.project.name.endsWith('dark'), key: LANGUAGE_KEY })
})

test('ticket details do not keep polling when no automation job exists', async ({ page }) => {
  const data = phase1Fixture()
  const ticket = data.tickets[0]!
  ticket.origin = 'user'
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: stateKey, value: JSON.stringify(data) })
  let requests = 0
  await page.route('**/api/automation/tickets/*', async (route) => {
    requests += 1
    await route.fulfill({ status: 404, json: { error: 'not_found' } })
  })
  await page.goto(`/tickets/${ticket.id}`)
  await expect(page.locator('.ai-panel')).toBeVisible()
  await expect.poll(() => requests).toBeGreaterThan(0)
  await page.waitForTimeout(600)
  const initialRequests = requests
  await page.waitForTimeout(4500)
  expect(requests).toBe(initialRequests)
})

test('new live tickets receive a review, require approval, and never send demo tickets', async ({ page }, info) => {
  const locale = projectLocale(info)
  const capture: { input: AiInput | null } = { input: null }
  let calls = 0
  await page.route('**/api/automation/tickets', async (route) => {
    calls += 1
    capture.input = route.request().postDataJSON() as AiInput
    const ticket = capture.input.tickets[0]!
    await route.fulfill({ status: 202, json: {
      kind: 'helpdesk-automation-job', schemaVersion: 1, ticketId: ticket.id,
      sourceUpdatedAt: ticket.updatedAt, status: 'processing', attempts: 1,
    } })
  })
  await page.route('**/api/automation/tickets/*', async (route) => {
    if (!capture.input) return route.fulfill({ status: 404, json: { error: 'not_found' } })
    const ticket = capture.input.tickets[0]!
    await route.fulfill({ status: 200, json: {
      kind: 'helpdesk-automation-job', schemaVersion: 1, ticketId: ticket.id,
      sourceUpdatedAt: ticket.updatedAt, status: 'completed', attempts: 1,
      result: { kind: 'helpdesk-ai-ticket-analysis', schemaVersion: 1, mode: 'ollama', model: 'qwen3:1.7b',
        analysis: { summary: 'A review draft.', suggestedPriority: 'high', suggestedCategory: ticket.category,
          suggestedSolution: 'Investigate the request.', suggestedResponse: 'We will review your request.',
          explanation: 'A human must verify the recommendation.', confidence: 0.8, humanReviewRequired: true } },
    } })
  })
  await setupWorkspace(page, locale)
  await page.goto('/tickets/new')
  await page.locator('[name="requesterName"]').fill('Example Requester')
  await page.locator('[name="department"]').fill('Operations')
  await page.locator('[name="title"]').fill('New local workflow request')
  await page.locator('[name="description"]').fill('The application cannot save a local report.')
  await page.getByRole('button', { name: text(locale, 'tickets.save'), exact: true }).click()
  await expect(page.getByText(text(locale, 'automation.queued'), { exact: true })).toBeVisible()
  expect(calls).toBe(1)
  expect(capture.input?.dataset).toBe('live')
  expect(capture.input?.tickets[0]?.origin).toBe('user')
  expect(capture.input?.privacy).toEqual({ excludePersonal: true, includeNotes: false })
  expect(capture.input?.tickets[0]).not.toHaveProperty('requesterName')
  expect(capture.input?.tickets[0]).not.toHaveProperty('notes')
  const before = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), stateKey)
  await page.getByRole('link', { name: text(locale, 'automation.openTicket'), exact: true }).click()
  await expect(page.getByText('A review draft.', { exact: true })).toBeVisible()
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), stateKey)).toEqual(before)
  const apply = page.getByRole('button', { name: text(locale, 'ai.apply'), exact: true })
  await expect(apply).toBeDisabled()
  await page.locator('.ai-recommendations input').first().check()
  await page.locator('.ai-approval input').check()
  await apply.click()
  const after = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), stateKey)
  expect(after.tickets[0].priority).toBe('high')
  expect(after.tickets[0].requesterName).toBe('Example Requester')
  expect(after.demoTickets).toEqual(before.demoTickets)

  await page.getByRole('button', { name: text(locale, 'workspace.demo'), exact: true }).click()
  await expect.poll(() => page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    if (!raw) return false
    const data = JSON.parse(raw) as { dataMode?: string; demoTickets?: unknown[] }
    return data.dataMode === 'demo' && Boolean(data.demoTickets?.length)
  }, stateKey)).toBe(true)
  await page.goto('/tickets/new')
  await expect(page.getByText(text(locale, 'tickets.demoTicket'), { exact: true })).toBeVisible()
  await page.locator('[name="requesterName"]').fill('Demo Requester')
  await page.locator('[name="department"]').fill('Example')
  await page.locator('[name="title"]').fill('Demo workflow request')
  await page.locator('[name="description"]').fill('This is a fictional demo ticket.')
  await page.getByRole('button', { name: text(locale, 'tickets.save'), exact: true }).click()
  await expect(page.getByText(text(locale, 'tickets.demoTicket'), { exact: true })).toBeVisible()
  expect(calls).toBe(1)
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').tickets[0].id, stateKey)).toBe(after.tickets[0].id)
})

test('a failed local workflow can be retried without modifying the saved ticket', async ({ page }, info) => {
  const locale = projectLocale(info)
  let input: AiInput | null = null
  let retried = false
  await page.route('**/api/automation/tickets', async (route) => {
    input = route.request().postDataJSON() as AiInput
    await route.fulfill({ status: 202, json: { kind: 'helpdesk-automation-job', schemaVersion: 1,
      ticketId: input.tickets[0]!.id, sourceUpdatedAt: input.tickets[0]!.updatedAt,
      status: 'processing', attempts: 1 } })
  })
  await page.route('**/api/automation/tickets/*', async (route) => {
    if (!input) return route.fulfill({ status: 404, json: { error: 'not_found' } })
    const ticket = input.tickets[0]!
    await route.fulfill({ status: 200, json: { kind: 'helpdesk-automation-job', schemaVersion: 1,
      ticketId: ticket.id, sourceUpdatedAt: ticket.updatedAt, status: retried ? 'completed' : 'failed', attempts: retried ? 2 : 1,
      ...(retried ? { result: { kind: 'helpdesk-ai-ticket-analysis', schemaVersion: 1, mode: 'ollama', model: 'qwen3:1.7b',
        analysis: { summary: 'Retry completed.', suggestedSolution: 'Inspect the issue.',
          suggestedResponse: 'We will review this issue.', explanation: 'Human review is required.',
          confidence: 0.6, humanReviewRequired: true } } } : { error: 'workflow_unavailable' }),
    } })
  })
  await page.route('**/api/automation/tickets/*/retry', async (route) => {
    retried = true
    const ticket = input!.tickets[0]!
    await route.fulfill({ status: 202, json: { kind: 'helpdesk-automation-job', schemaVersion: 1,
      ticketId: ticket.id, sourceUpdatedAt: ticket.updatedAt, status: 'processing', attempts: 2 } })
  })
  await setupWorkspace(page, locale)
  await page.goto('/tickets/new')
  await page.locator('[name="requesterName"]').fill('Example Requester')
  await page.locator('[name="department"]').fill('Operations')
  await page.locator('[name="title"]').fill('Retry local workflow')
  await page.locator('[name="description"]').fill('The report cannot be saved locally.')
  await page.getByRole('button', { name: text(locale, 'tickets.save'), exact: true }).click()
  await expect(page.getByText(text(locale, 'automation.queued'), { exact: true })).toBeVisible()
  await page.getByRole('link', { name: text(locale, 'automation.openTicket'), exact: true }).click()
  const saved = await page.evaluate((key) => localStorage.getItem(key), stateKey)
  await expect(page.getByText(text(locale, 'automation.failed'), { exact: true })).toBeVisible()
  await page.getByRole('button', { name: text(locale, 'automation.retry'), exact: true }).click()
  await expect(page.getByText('Retry completed.', { exact: true })).toBeVisible()
  expect(await page.evaluate((key) => localStorage.getItem(key), stateKey)).toBe(saved)
})

test('simulated workflow output is labeled and cannot be applied without approval', async ({ page }, info) => {
  const locale = projectLocale(info)
  let input: AiInput | null = null
  await page.route('**/api/automation/tickets', async (route) => {
    input = route.request().postDataJSON() as AiInput
    await route.fulfill({ status: 202, json: { kind: 'helpdesk-automation-job', schemaVersion: 1,
      ticketId: input.tickets[0]!.id, sourceUpdatedAt: input.tickets[0]!.updatedAt,
      status: 'processing', attempts: 1 } })
  })
  await page.route('**/api/automation/tickets/*', async (route) => {
    if (!input) return route.fulfill({ status: 404, json: { error: 'not_found' } })
    const ticket = input.tickets[0]!
    await route.fulfill({ status: 200, json: { kind: 'helpdesk-automation-job', schemaVersion: 1,
      ticketId: ticket.id, sourceUpdatedAt: ticket.updatedAt, status: 'completed', attempts: 1,
      result: { kind: 'helpdesk-ai-ticket-analysis', schemaVersion: 1, mode: 'demo', model: 'simulated',
        analysis: { summary: 'Simulated review only.', suggestedPriority: 'high',
          suggestedSolution: 'Inspect locally.', suggestedResponse: 'We will inspect this request.',
          explanation: 'A human must approve this example.', confidence: 0.5, humanReviewRequired: true } } } })
  })
  await setupWorkspace(page, locale)
  await page.goto('/tickets/new')
  await page.locator('[name="requesterName"]').fill('Example Requester')
  await page.locator('[name="department"]').fill('Operations')
  await page.locator('[name="title"]').fill('Simulated workflow request')
  await page.locator('[name="description"]').fill('A fictional issue for workflow verification.')
  await page.getByRole('button', { name: text(locale, 'tickets.save'), exact: true }).click()
  await page.getByRole('link', { name: text(locale, 'automation.openTicket'), exact: true }).click()
  const saved = await page.evaluate((key) => localStorage.getItem(key), stateKey)
  await expect(page.getByText('Simulated review only.', { exact: true })).toBeVisible()
  await expect(page.getByText(text(locale, 'ai.simulated'), { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: text(locale, 'ai.apply'), exact: true })).toBeDisabled()
  expect(await page.evaluate((key) => localStorage.getItem(key), stateKey)).toBe(saved)
})

test('a static HTML automation fallback never claims a saved ticket was queued', async ({ page }, info) => {
  const locale = projectLocale(info)
  await page.route('**/api/automation/tickets', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>SPA fallback</title>' }))
  await setupWorkspace(page, locale)
  await page.goto('/tickets/new')
  await page.locator('[name="requesterName"]').fill('Example Requester')
  await page.locator('[name="department"]').fill('Operations')
  await page.locator('[name="title"]').fill('Fictional offline workflow request')
  await page.locator('[name="description"]').fill('The local report cannot be saved.')
  await page.getByRole('button', { name: text(locale, 'tickets.save'), exact: true }).click()
  await expect(page.getByText(text(locale, 'automation.failed'), { exact: true })).toBeVisible()
  await expect(page.getByText(text(locale, 'automation.queued'), { exact: true })).toHaveCount(0)
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), stateKey)
  expect(saved.tickets[0].title).toBe('Fictional offline workflow request')
  expect(saved.demoTickets).toEqual([])
})
