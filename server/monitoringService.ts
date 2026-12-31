import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { emptyMonitoringBucket, isFeedbackEvent, isMonitoringSnapshot, type AiProvider, type FeedbackEvent, type MonitoringDataset, type MonitoringSnapshot, type RetrievalOutcome } from '../src/domain/monitoring'

export class MonitoringError extends Error {
  readonly code: 'invalid_request' | 'storage_unavailable'
  constructor(code: MonitoringError['code']) { super(code); this.code = code }
}

interface StoredMonitoring { snapshot: MonitoringSnapshot; seenFeedbackIds: string[] }
const emptySnapshot = (): MonitoringSnapshot => ({ kind: 'helpdesk-ai-monitoring', schemaVersion: 1,
  live: emptyMonitoringBucket(), demo: emptyMonitoringBucket() })
const isStored = (value: unknown): value is StoredMonitoring => {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return Object.keys(record).every((key) => ['snapshot', 'seenFeedbackIds'].includes(key)) &&
    isMonitoringSnapshot(record.snapshot) && Array.isArray(record.seenFeedbackIds) && record.seenFeedbackIds.length <= 1000 &&
    record.seenFeedbackIds.every((id: unknown) => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id))
}

const upgradeLocalAggregate = (value: unknown): unknown => {
  if (!value || typeof value !== 'object') return value
  const record = value as Record<string, unknown>
  if (!record.snapshot || typeof record.snapshot !== 'object') return value
  const snapshot = record.snapshot as Record<string, unknown>
  for (const dataset of ['live', 'demo']) {
    if (!snapshot[dataset] || typeof snapshot[dataset] !== 'object') return value
    const bucket = snapshot[dataset] as Record<string, unknown>
    if ('feedbackByProvider' in bucket) continue
    if (!bucket.providers || typeof bucket.providers !== 'object' || !bucket.feedback || typeof bucket.feedback !== 'object') return value
    const providers = bucket.providers as Record<string, unknown>
    const feedback = bucket.feedback as Record<string, unknown>
    const active = (['demo', 'ollama', 'gemini'] as const).filter((provider) => typeof providers[provider] === 'number' && Number(providers[provider]) > 0)
    const hasFeedback = (['accepted', 'rejected', 'categoryCorrections', 'priorityCorrections'] as const).some((key) => Number(feedback[key]) > 0)
    if (active.length > 1 && hasFeedback || active.length === 0 && hasFeedback) return value
    bucket.feedbackByProvider = {
      demo: { accepted: 0, rejected: 0, categoryCorrections: 0, priorityCorrections: 0 },
      ollama: { accepted: 0, rejected: 0, categoryCorrections: 0, priorityCorrections: 0 },
      gemini: { accepted: 0, rejected: 0, categoryCorrections: 0, priorityCorrections: 0 },
    }
    if (active.length === 1) (bucket.feedbackByProvider as Record<string, unknown>)[active[0]!] = structuredClone(feedback)
  }
  return value
}

export class MonitoringService {
  private readonly path: string | null
  private data: StoredMonitoring = { snapshot: emptySnapshot(), seenFeedbackIds: [] }
  private loadFailed = false

  constructor(path: string | null = process.env.NODE_ENV === 'test' ? null : process.env.AI_MONITORING_PATH ?? '.local/monitoring/summary.json') {
    this.path = path ? resolve(path) : null
    if (!this.path) return
    try {
      const loaded: unknown = upgradeLocalAggregate(JSON.parse(readFileSync(this.path, 'utf8')) as unknown)
      if (!isStored(loaded)) throw new Error('monitoring_store_corrupt')
      this.data = loaded
    } catch (error) {
      this.loadFailed = (error as NodeJS.ErrnoException).code !== 'ENOENT'
    }
  }

  private save(next: StoredMonitoring) {
    if (this.loadFailed) throw new MonitoringError('storage_unavailable')
    if (this.path) {
      const temporary = `${this.path}.${randomUUID()}.tmp`
      try {
        mkdirSync(dirname(this.path), { recursive: true })
        writeFileSync(temporary, JSON.stringify(next), { encoding: 'utf8', mode: 0o600, flag: 'wx' })
        renameSync(temporary, this.path)
      } catch {
        try { rmSync(temporary, { force: true }) } catch { /* Preserve the storage error. */ }
        throw new MonitoringError('storage_unavailable')
      }
    }
    this.data = next
  }

  snapshot(): MonitoringSnapshot {
    if (this.loadFailed) throw new MonitoringError('storage_unavailable')
    return structuredClone(this.data.snapshot)
  }

  recordRequest(event: { dataset: MonitoringDataset; provider: AiProvider; success: boolean;
    durationMs: number; retrieval: RetrievalOutcome; withheldCategory: boolean }): boolean {
    if (this.loadFailed) return false
    const next = structuredClone(this.data)
    const bucket = next.snapshot[event.dataset]
    bucket.requests += 1
    bucket[event.success ? 'successes' : 'failures'] += 1
    const duration = Number.isFinite(event.durationMs) ? Math.max(0, Math.min(600000, Math.round(event.durationMs))) : 0
    bucket.durationMs += duration
    bucket.providers[event.provider] += 1
    bucket.providerStats[event.provider][event.success ? 'successes' : 'failures'] += 1
    bucket.providerStats[event.provider].durationMs += duration
    if (event.success) {
      bucket.retrieval[event.retrieval] += 1
      if (event.withheldCategory) bucket.withheldCategory += 1
    }
    try { this.save(next); return true } catch { return false }
  }

  recordFeedback(value: unknown): { duplicate: boolean } {
    if (!isFeedbackEvent(value)) throw new MonitoringError('invalid_request')
    const event: FeedbackEvent = value
    if (this.loadFailed) throw new MonitoringError('storage_unavailable')
    if (this.data.seenFeedbackIds.includes(event.eventId)) return { duplicate: true }
    const next = structuredClone(this.data)
    next.seenFeedbackIds = [...next.seenFeedbackIds, event.eventId].slice(-1000)
    const feedback = next.snapshot[event.dataset].feedback
    const providerFeedback = next.snapshot[event.dataset].feedbackByProvider[event.provider]
    feedback[event.decision] += 1
    providerFeedback[event.decision] += 1
    if (event.decision === 'accepted') {
      if (event.categoryCorrected) { feedback.categoryCorrections += 1; providerFeedback.categoryCorrections += 1 }
      if (event.priorityCorrected) { feedback.priorityCorrections += 1; providerFeedback.priorityCorrections += 1 }
    }
    this.save(next)
    return { duplicate: false }
  }
}
