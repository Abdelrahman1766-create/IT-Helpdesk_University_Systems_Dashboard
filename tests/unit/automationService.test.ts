import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AddressInfo } from 'node:net'
import { readFileSync as readFixture } from 'node:fs'
import { AutomationService } from '../../server/automationService'
import { createAiServer } from '../../server/index'
import type { AiInput } from '../../src/domain/aiContract'
import { isAutomationJobResponse } from '../../src/domain/automation'

const dirs: string[] = []
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }) })

const fixture = (): AiInput => JSON.parse(readFixture('docs/examples/ai-input.json', 'utf8')) as AiInput
const output = () => ({ kind: 'helpdesk-ai-ticket-analysis', schemaVersion: 1, mode: 'ollama', model: 'qwen3:1.7b',
  analysis: { summary: 'The monitor has no signal.', suggestedCategory: 'hardware', suggestedPriority: 'medium',
    suggestedSolution: 'Inspect the cable.', suggestedResponse: 'We will inspect the monitor.',
    explanation: 'A device issue is plausible.', confidence: 0.8, humanReviewRequired: true } })
const setup = (fetcher: typeof fetch, logPath?: string) => {
  const dir = mkdtempSync(join(tmpdir(), 'helpdesk-automation-'))
  dirs.push(dir)
  return { service: new AutomationService({ providerMode: 'ollama', fetcher, logPath: logPath ?? join(dir, 'log.jsonl'),
    webhookUrl: 'http://127.0.0.1:5678/webhook/helpdesk-ticket-created' }), dir }
}

describe('ticket automation boundary', () => {
  it('rejects demo data, non-local webhooks, and non-Ollama configuration', () => {
    const fetcher = vi.fn()
    const { service, dir } = setup(fetcher as unknown as typeof fetch)
    const demo = fixture()
    demo.dataset = 'demo'
    demo.tickets[0]!.origin = 'demo'
    expect(() => service.submit(demo)).toThrow('invalid_request')
    expect(() => new AutomationService({ providerMode: 'ollama', webhookUrl: 'https://remote.example/webhook', logPath: join(dir, 'remote.jsonl') }).submit(fixture())).toThrow('not_configured')
    expect(() => new AutomationService({ providerMode: 'demo', logPath: join(dir, 'demo.jsonl') }).submit(fixture())).toThrow('not_configured')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('accepts a simulated review only with explicit local opt-in and still isolates demo tickets', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'helpdesk-automation-demo-'))
    dirs.push(dir)
    const fetcher = vi.fn(async () => Response.json({ ...output(), mode: 'demo', model: 'simulated' }))
    const service = new AutomationService({ providerMode: 'demo', allowSimulated: true,
      fetcher: fetcher as typeof fetch, logPath: join(dir, 'log.jsonl') })
    const input = fixture()
    const original = JSON.stringify(input)
    service.submit(input)
    await vi.waitFor(() => expect(service.get(input.tickets[0]!.id)?.status).toBe('completed'))
    expect(service.get(input.tickets[0]!.id)?.result?.mode).toBe('demo')
    expect(service.get(input.tickets[0]!.id)?.result?.analysis.humanReviewRequired).toBe(true)
    expect(JSON.stringify(input)).toBe(original)
    const demo = fixture()
    demo.dataset = 'demo'
    demo.tickets[0]!.origin = 'demo'
    expect(() => service.submit(demo)).toThrow('invalid_request')
    expect(fetcher).toHaveBeenCalledOnce()

    const mismatched = new AutomationService({ providerMode: 'demo', allowSimulated: true,
      fetcher: vi.fn(async () => Response.json(output())) as typeof fetch,
      logPath: join(dir, 'mismatched.jsonl') })
    mismatched.submit(input)
    await vi.waitFor(() => expect(mismatched.get(input.tickets[0]!.id)?.status).toBe('failed'))
    expect(mismatched.get(input.tickets[0]!.id)?.error).toBe('invalid_result')
  })

  it('runs once for duplicate submissions and restores completed idempotency metadata without ticket text', async () => {
    let release!: (response: Response) => void
    const fetcher = vi.fn(() => new Promise<Response>((resolve) => { release = resolve }))
    const { service, dir } = setup(fetcher as typeof fetch)
    const input = fixture()
    const id = input.tickets[0]!.id
    const original = JSON.stringify(input)
    expect(service.submit(input).status).toBe('processing')
    expect(service.submit({ ...input, exportedAt: '2026-12-30T00:00:00.000Z' }).attempts).toBe(1)
    expect(fetcher).toHaveBeenCalledOnce()
    release(Response.json({ ...output(), sources: [{ documentId: '70000000-0000-4000-8000-000000000001',
      chunkId: '0', title: 'Monitor guide', excerpt: 'Check the monitor cable before replacing hardware.' }] }))
    await vi.waitFor(() => expect(service.get(id)?.status).toBe('completed'))
    const result = service.get(id)
    expect(isAutomationJobResponse(result, new Set(['hardware']))).toBe(true)
    expect(result?.result?.analysis.humanReviewRequired).toBe(true)
    expect(result?.result?.sources?.[0]?.title).toBe('Monitor guide')
    expect(JSON.stringify(input)).toBe(original)
    const logPath = join(dir, 'log.jsonl')
    expect(readFileSync(logPath, 'utf8')).not.toContain(input.tickets[0]!.description)
    expect(readFileSync(logPath, 'utf8')).not.toContain(input.tickets[0]!.title)
    const restored = new AutomationService({ providerMode: 'ollama', fetcher: fetcher as typeof fetch,
      webhookUrl: 'http://127.0.0.1:5678/webhook/helpdesk-ticket-created', logPath })
    expect(restored.get(id)?.status).toBe('completed')
    expect(restored.get(id)?.result).toBeUndefined()
    expect(restored.submit(input).attempts).toBe(1)
    expect(fetcher).toHaveBeenCalledOnce()
  })

  it('records failures and allows explicit retry but rejects conflicting or invalid results', async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(Response.json(output()))
    const { service } = setup(fetcher as typeof fetch)
    const input = fixture()
    const id = input.tickets[0]!.id
    service.submit(input)
    await vi.waitFor(() => expect(service.get(id)?.status).toBe('failed'))
    expect(service.get(id)?.error).toBe('workflow_unavailable')
    expect(() => service.submit({ ...input, tickets: [{ ...input.tickets[0]!, title: 'Different ticket' }] })).toThrow('conflict')
    expect(service.submit(input, id).attempts).toBe(2)
    await vi.waitFor(() => expect(service.get(id)?.status).toBe('completed'))
    expect(() => service.submit(input, id)).toThrow('not_retryable')
    expect(fetcher).toHaveBeenCalledTimes(2)

    const invalidFetcher = vi.fn(async () => Response.json({ ...output(), mode: 'demo' }))
    const other = setup(invalidFetcher as typeof fetch).service
    other.submit(input)
    await vi.waitFor(() => expect(other.get(id)?.status).toBe('failed'))
    expect(other.get(id)?.error).toBe('invalid_result')

    const oversized = setup(vi.fn(async () => new Response('x'.repeat(70000), { status: 200 })) as typeof fetch).service
    oversized.submit(input)
    await vi.waitFor(() => expect(oversized.get(id)?.status).toBe('failed'))
    expect(oversized.get(id)?.error).toBe('invalid_result')
  })

  it('exposes same-origin submit/status routes without accepting demo tickets', async () => {
    const fetcher = vi.fn(async () => Response.json(output()))
    const { service } = setup(fetcher as typeof fetch)
    const server = createAiServer(service)
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const input = fixture()
    const headers = { 'Content-Type': 'application/json', Origin: 'http://127.0.0.1:5186' }
    try {
      const submitted = await fetch(`${base}/api/automation/tickets`, { method: 'POST', headers, body: JSON.stringify(input) })
      expect(submitted.status).toBe(202)
      expect((await submitted.json() as { status: string }).status).toBe('processing')
      await vi.waitFor(() => expect(service.get(input.tickets[0]!.id)?.status).toBe('completed'))
      const status = await fetch(`${base}/api/automation/tickets/${input.tickets[0]!.id}`, { headers })
      expect(status.status).toBe(200)
      expect(isAutomationJobResponse(await status.json(), new Set(['hardware']))).toBe(true)
      expect((await fetch(`${base}/api/automation/tickets`, { method: 'POST', headers, body: JSON.stringify(input) })).status).toBe(200)
      expect(fetcher).toHaveBeenCalledOnce()
      const demo = fixture()
      demo.dataset = 'demo'
      demo.tickets[0]!.origin = 'demo'
      expect((await fetch(`${base}/api/automation/tickets`, { method: 'POST', headers, body: JSON.stringify(demo) })).status).toBe(400)
      expect((await fetch(`${base}/api/automation/tickets`, { method: 'POST', headers: { ...headers, Origin: 'https://other.example' }, body: JSON.stringify(input) })).status).toBe(403)
      expect((await fetch(`${base}/api/automation/tickets/${input.tickets[0]!.id}/retry`, { method: 'POST', headers, body: JSON.stringify(input) })).status).toBe(409)
    } finally { await new Promise<void>((resolve) => server.close(() => resolve())) }
  })

  it('keeps the importable workflow read-only and wired only to local analysis', () => {
    const workflow = JSON.parse(readFixture('automation/n8n/helpdesk-ticket-created.json', 'utf8')) as {
      nodes: Array<{ name: string; type: string; parameters: Record<string, unknown> }>
      connections: Record<string, { main: Array<Array<{ node: string }>> }>
    }
    expect(workflow.nodes.map((node) => node.type)).toEqual([
      'n8n-nodes-base.webhook', 'n8n-nodes-base.httpRequest', 'n8n-nodes-base.respondToWebhook',
    ])
    expect(workflow.nodes[1]?.parameters.url).toBe('http://127.0.0.1:8787/api/ai/analyze')
    expect(workflow.connections['New ticket webhook']?.main[0]?.[0]?.node).toBe('Analyze with local AI backend')
    expect(workflow.connections['Analyze with local AI backend']?.main[0]?.[0]?.node).toBe('Return recommendation')
  })
})
