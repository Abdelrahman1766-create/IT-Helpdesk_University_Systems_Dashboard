import { describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AddressInfo } from 'node:net'
import { createAiServer } from '../../server/index'
import { MonitoringService } from '../../server/monitoringService'
import { isMonitoringSnapshot } from '../../src/domain/monitoring'
import type { FeedbackEvent } from '../../src/domain/monitoring'

const event: FeedbackEvent = { eventId: '00000000-0000-4000-8000-000000000001', dataset: 'live', provider: 'ollama',
  decision: 'accepted', categoryCorrected: true, priorityCorrected: false }

describe('aggregate AI monitoring', () => {
  it('separates working and demo requests, provider timing, retrieval and feedback', () => {
    const service = new MonitoringService(null)
    service.recordRequest({ dataset: 'live', provider: 'ollama', success: true, durationMs: 1800, retrieval: 'retrieved', withheldCategory: false })
    service.recordRequest({ dataset: 'live', provider: 'ollama', success: false, durationMs: 200, retrieval: 'not-applicable', withheldCategory: false })
    service.recordRequest({ dataset: 'demo', provider: 'demo', success: true, durationMs: 5, retrieval: 'not-applicable', withheldCategory: true })
    expect(service.recordFeedback(event)).toEqual({ duplicate: false })
    expect(service.recordFeedback(event)).toEqual({ duplicate: true })
    const result = service.snapshot()
    expect(isMonitoringSnapshot(result)).toBe(true)
    expect(result.live.requests).toBe(2)
    expect(result.live.providerStats.ollama).toEqual({ successes: 1, failures: 1, durationMs: 2000 })
    expect(result.live.retrieval.retrieved).toBe(1)
    expect(result.live.feedback).toEqual({ accepted: 1, rejected: 0, categoryCorrections: 1, priorityCorrections: 0 })
    expect(result.live.feedbackByProvider.ollama).toEqual({ accepted: 1, rejected: 0, categoryCorrections: 1, priorityCorrections: 0 })
    expect(result.demo.requests).toBe(1)
    expect(result.demo.providers.demo).toBe(1)
    expect(result.demo.withheldCategory).toBe(1)
  })
  it('rejects malformed or privacy-leaking feedback', () => {
    const service = new MonitoringService(null)
    expect(() => service.recordFeedback({ ...event, ticketTitle: 'Private request' })).toThrow('invalid_request')
    expect(() => service.recordFeedback({ ...event, eventId: 'not-a-uuid' })).toThrow('invalid_request')
    expect(() => service.recordFeedback({ ...event, decision: 'rejected' })).toThrow('invalid_request')
  })
  it('persists only aggregate data and handles corruption without replacing it', () => {
    const directory = mkdtempSync(join(tmpdir(), 'helpdesk-monitoring-'))
    try {
      const path = join(directory, 'summary.json')
      const service = new MonitoringService(path)
      service.recordRequest({ dataset: 'live', provider: 'gemini', success: true, durationMs: 70, retrieval: 'not-applicable', withheldCategory: false })
      service.recordFeedback(event)
      const raw = readFileSync(path, 'utf8')
      expect(raw).not.toContain('Private request')
      expect(raw).not.toContain('ticketTitle')
      expect(new MonitoringService(path).snapshot().live.feedback.accepted).toBe(1)
      writeFileSync(path, '{broken')
      expect(() => new MonitoringService(path).snapshot()).toThrow('storage_unavailable')
      expect(readFileSync(path, 'utf8')).toBe('{broken')
    } finally { rmSync(directory, { recursive: true, force: true }) }
  })
  it('preserves older local aggregate feedback when its only provider is unambiguous', () => {
    const directory = mkdtempSync(join(tmpdir(), 'helpdesk-monitoring-'))
    try {
      const path = join(directory, 'summary.json')
      const service = new MonitoringService(path)
      service.recordRequest({ dataset: 'demo', provider: 'demo', success: true, durationMs: 3, retrieval: 'not-applicable', withheldCategory: false })
      service.recordFeedback({ ...event, dataset: 'demo', provider: 'demo' })
      const older = JSON.parse(readFileSync(path, 'utf8')) as { snapshot: Record<string, Record<string, unknown>> }
      delete older.snapshot.live!.feedbackByProvider
      delete older.snapshot.demo!.feedbackByProvider
      writeFileSync(path, JSON.stringify(older))
      const restored = new MonitoringService(path).snapshot()
      expect(restored.demo.feedbackByProvider.demo.accepted).toBe(1)
      expect(restored.demo.feedback.accepted).toBe(1)
      expect(readFileSync(path, 'utf8')).toBe(JSON.stringify(older))
    } finally { rmSync(directory, { recursive: true, force: true }) }
  })
})

describe('monitoring HTTP boundary', () => {
  it('counts valid analyses and accepts idempotent feedback without ticket text', async () => {
    const monitoring = new MonitoringService(null)
    const server = createAiServer(undefined, undefined, monitoring)
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    try {
      const input = JSON.parse(readFileSync('docs/examples/ai-input.json', 'utf8')) as Record<string, unknown>
      input.tickets = [{ ...(input.tickets as Record<string, unknown>[])[0], description: 'Private fictional diagnostic detail' }]
      const headers = { 'Content-Type': 'application/json', Origin: 'http://127.0.0.1:5186' }
      expect((await fetch(`${base}/api/ai/analyze`, { method: 'POST', headers, body: JSON.stringify(input) })).status).toBe(200)
      expect((await fetch(`${base}/api/ai/analyze`, { method: 'POST', headers, body: '{}' })).status).toBe(400)
      const postFeedback = () => fetch(`${base}/api/monitoring/feedback`, { method: 'POST', headers, body: JSON.stringify(event) })
      expect(await (await postFeedback()).json()).toMatchObject({ duplicate: false })
      expect(await (await postFeedback()).json()).toMatchObject({ duplicate: true })
      expect((await fetch(`${base}/api/monitoring`, { headers: { Origin: 'https://other.example' } })).status).toBe(403)
      const snapshot = await (await fetch(`${base}/api/monitoring`)).json()
      expect(isMonitoringSnapshot(snapshot)).toBe(true)
      expect(snapshot.live.requests).toBe(1)
      expect(snapshot.live.feedback.accepted).toBe(1)
      expect(JSON.stringify(snapshot)).not.toContain('Private fictional diagnostic detail')
    } finally { await new Promise<void>((resolve) => server.close(() => resolve())) }
  })
})
