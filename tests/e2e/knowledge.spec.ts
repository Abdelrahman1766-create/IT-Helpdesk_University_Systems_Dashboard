import { expect, test } from '@playwright/test'
import { LANGUAGE_KEY } from '../../src/i18n/preferences'
import { assertNoOverflow, projectLocale, setupWorkspace, stateKey, text } from './localeFixtures'

const docId = '70000000-0000-4000-8000-000000000001'
const article = 'The workstation monitor has no signal after reconnecting the dock. Check the display cable and input setting.'

test.beforeEach(async ({ page }, info) => {
  await page.addInitScript(({ locale, dark, key }) => {
    localStorage.setItem(key, locale)
    localStorage.setItem('it-helpdesk:theme', dark ? 'dark' : 'light')
  }, { locale: projectLocale(info), dark: info.project.name.endsWith('dark'), key: LANGUAGE_KEY })
})

test('knowledge articles can be added, found, previewed and deleted without changing tickets', async ({ page }, info) => {
  const locale = projectLocale(info)
  let document: Record<string, unknown> | null = null
  await page.route('**/api/knowledge**', async (route) => {
    const url = new URL(route.request().url())
    if (route.request().method() === 'POST') {
      const input = route.request().postDataJSON() as Record<string, unknown>
      expect(input.privacyApproved).toBe(true)
      document = { ...input, id: docId, createdAt: '2026-12-30T12:00:00.000Z' }
      return route.fulfill({ status: 201, json: { ...document, content: undefined, privacyApproved: undefined, length: article.length } })
    }
    if (route.request().method() === 'DELETE') { document = null; return route.fulfill({ status: 200, json: { status: 'deleted' } }) }
    if (url.pathname.endsWith('/search')) return route.fulfill({ status: 200, json: { kind: 'helpdesk-knowledge-search', schemaVersion: 1,
      sources: document ? [{ documentId: docId, chunkId: '0', title: 'Monitor guide', excerpt: article }] : [] } })
    if (url.pathname.endsWith(docId)) return route.fulfill({ status: 200, json: document })
    return route.fulfill({ status: 200, json: { kind: 'helpdesk-knowledge-list', schemaVersion: 1,
      documents: document ? [{ id: docId, title: 'Monitor guide', language: locale, templateId: 'e-commerce', format: 'text',
        createdAt: '2026-12-30T12:00:00.000Z', length: article.length }] : [] } })
  })
  await setupWorkspace(page, locale)
  const before = await page.evaluate((key) => localStorage.getItem(key), stateKey)
  await page.goto('/knowledge')
  await expect(page.getByRole('heading', { name: text(locale, 'kb.nav') })).toBeVisible()
  await expect(page.getByText(text(locale, 'kb.empty'), { exact: true })).toBeVisible()
  await page.getByLabel(text(locale, 'kb.documentTitle')).fill('Monitor guide')
  await page.getByLabel(text(locale, 'kb.content')).fill(article)
  const save = page.getByRole('button', { name: text(locale, 'kb.save') })
  await expect(save).toBeDisabled()
  await page.getByLabel(text(locale, 'kb.privacyApproval')).check()
  await page.getByLabel(text(locale, 'kb.content')).fill(`${article} `)
  await expect(save).toBeDisabled()
  await page.getByLabel(text(locale, 'kb.privacyApproval')).check()
  await save.click()
  await expect(page.locator('.kb-row')).toContainText('Monitor guide')
  await page.getByRole('textbox', { name: text(locale, 'kb.searchTitle') }).fill('monitor dock')
  await page.getByRole('button', { name: text(locale, 'kb.search'), exact: true }).click()
  await expect(page.locator('.kb-result')).toContainText('display cable')
  await page.getByRole('button', { name: text(locale, 'kb.view') }).click()
  await expect(page.locator('.kb-preview')).toContainText('display cable')
  await page.getByRole('button', { name: text(locale, 'kb.delete'), exact: true }).click()
  await page.getByTestId('confirm-action').click()
  await expect(page.getByText(text(locale, 'kb.empty'), { exact: true })).toBeVisible()
  expect(await page.evaluate((key) => localStorage.getItem(key), stateKey)).toBe(before)
  await assertNoOverflow(page)
})

test('retrieved references appear as review context, not applied ticket changes', async ({ page }, info) => {
  const locale = projectLocale(info)
  let knowledgeDown = false
  await page.route('**/api/automation/tickets', (route) => route.fulfill({ status: 503, json: { error: 'not_configured' } }))
  await page.route('**/api/ai/analyze', (route) => route.fulfill({ status: 200, json: {
    kind: 'helpdesk-ai-ticket-analysis', schemaVersion: 1, mode: 'ollama', model: 'qwen3:1.7b',
    analysis: { summary: 'A monitor needs inspection.', suggestedPriority: 'high', suggestedSolution: 'Check the cable.',
      suggestedResponse: 'We will inspect this issue.', explanation: 'A local guide mentions the cable.', confidence: 0.8, humanReviewRequired: true,
      ...(!knowledgeDown ? { sourceEvidence: { documentId: docId, chunkId: '0', quote: 'Check the display cable and input setting.' } } : {}) },
    ...(knowledgeDown ? { knowledgeUnavailable: true } :
      { sources: [{ documentId: docId, chunkId: '0', title: 'Monitor guide', excerpt: article }] }),
  } }))
  await setupWorkspace(page, locale)
  await page.goto('/tickets/new')
  await page.locator('[name="requesterName"]').fill('Example Requester')
  await page.locator('[name="department"]').fill('IT')
  await page.locator('[name="title"]').fill('External monitor has no signal')
  await page.locator('[name="description"]').fill('The docked display is blank.')
  await page.getByRole('button', { name: text(locale, 'tickets.save'), exact: true }).click()
  const ticketId = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').tickets[0].id as string, stateKey)
  await page.goto(`/tickets/${ticketId}`)
  const before = await page.evaluate((key) => localStorage.getItem(key), stateKey)
  await page.getByRole('button', { name: text(locale, 'ai.analyze'), exact: true }).click()
  await expect(page.getByRole('region', { name: text(locale, 'kb.sources') })).toContainText('Monitor guide')
  await expect(page.getByText(text(locale, 'kb.sourcesNote'))).toBeVisible()
  await expect(page.locator('.ai-knowledge')).toContainText(docId)
  await expect(page.locator('.ai-source-evidence')).toContainText('Check the display cable and input setting.')
  await expect(page.locator('.ai-source-evidence')).toContainText(text(locale, 'kb.evidenceQuote'))
  await expect(page.getByRole('button', { name: text(locale, 'ai.apply') })).toBeDisabled()
  knowledgeDown = true
  await page.getByRole('button', { name: text(locale, 'ai.retry'), exact: true }).click()
  await expect(page.getByText(text(locale, 'kb.unavailableAnalysis'))).toBeVisible()
  await expect(page.locator('.ai-knowledge')).toHaveCount(0)
  await expect(page.locator('.ai-source-evidence')).toHaveCount(0)
  expect(await page.evaluate((key) => localStorage.getItem(key), stateKey)).toBe(before)
  await assertNoOverflow(page)
})

test('demo workspace does not load or edit working knowledge articles', async ({ page }, info) => {
  const locale = projectLocale(info)
  let calls = 0
  await page.route('**/api/knowledge**', (route) => { calls += 1; return route.fulfill({ status: 500, json: { error: 'unexpected' } }) })
  await page.goto('/')
  await page.getByRole('button', { name: text(locale, 'workspace.tryDemo'), exact: true }).click()
  await page.goto('/knowledge')
  await expect(page.getByText(text(locale, 'kb.demoReadOnly'), { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: text(locale, 'kb.save') })).toHaveCount(0)
  expect(calls).toBe(0)
  await assertNoOverflow(page)
})

test('static HTML knowledge write fallbacks never claim an article was saved or deleted', async ({ page }, info) => {
  const locale = projectLocale(info)
  const summary = { id: docId, title: 'Monitor guide', language: locale, templateId: 'e-commerce', format: 'text',
    createdAt: '2026-12-30T12:00:00.000Z', length: article.length }
  await page.route('**/api/knowledge**', (route) => {
    if (route.request().method() !== 'GET') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>SPA fallback</title>' })
    return route.fulfill({ status: 200, json: { kind: 'helpdesk-knowledge-list', schemaVersion: 1, documents: [summary] } })
  })
  await setupWorkspace(page, locale)
  const before = await page.evaluate((key) => localStorage.getItem(key), stateKey)
  await page.goto('/knowledge')
  await expect(page.locator('.kb-row')).toContainText('Monitor guide')
  await page.getByLabel(text(locale, 'kb.documentTitle')).fill('Another guide')
  await page.getByLabel(text(locale, 'kb.content')).fill(article)
  await page.getByLabel(text(locale, 'kb.privacyApproval')).check()
  await page.getByRole('button', { name: text(locale, 'kb.save') }).click()
  await expect(page.getByText(text(locale, 'kb.offline'), { exact: true })).toBeVisible()
  await expect(page.getByLabel(text(locale, 'kb.documentTitle'))).toHaveValue('Another guide')
  await expect(page.getByText(text(locale, 'kb.saved'), { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: text(locale, 'kb.delete'), exact: true }).click()
  await page.getByTestId('confirm-action').click()
  await expect(page.locator('.kb-row')).toContainText('Monitor guide')
  await expect(page.getByText(text(locale, 'kb.deleted'), { exact: true })).toHaveCount(0)
  expect(await page.evaluate((key) => localStorage.getItem(key), stateKey)).toBe(before)
})
