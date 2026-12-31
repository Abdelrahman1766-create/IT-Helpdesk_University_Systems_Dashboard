import { createHash } from 'node:crypto'
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { isValidAnalysisInput } from './aiService'
import { isAiAnalysisResponse, type AiAnalysisResponse } from '../src/domain/aiAnalysis'
import type { AiInput } from '../src/domain/aiContract'
import type { AutomationFailure, AutomationJobResponse, AutomationStatus } from '../src/domain/automation'

interface Job {
  ticketId: string
  sourceUpdatedAt: string
  fingerprint: string
  status: AutomationStatus
  attempts: number
  result?: AiAnalysisResponse
  error?: AutomationFailure
}

export class AutomationError extends Error {
  readonly code: 'invalid_request' | 'not_configured' | 'conflict' | 'not_found' | 'not_retryable' | 'log_unavailable'
  constructor(code: AutomationError['code']) {
    super(code)
    this.code = code
  }
}

export interface AutomationOptions {
  logPath?: string
  webhookUrl?: string
  providerMode?: string
  allowSimulated?: boolean
  fetcher?: typeof fetch
}

const fingerprintOf = (input: AiInput) => createHash('sha256').update(JSON.stringify({
  dataset: input.dataset, workspace: input.workspace.templateId, ticket: input.tickets[0],
})).digest('hex')

export class AutomationService {
  private readonly jobs = new Map<string, Job>()
  private readonly logPath: string
  private readonly webhookUrl: string
  private readonly providerMode: string
  private readonly allowSimulated: boolean
  private readonly fetcher: typeof fetch

  constructor(options: AutomationOptions = {}) {
    this.logPath = resolve(options.logPath ?? process.env.AUTOMATION_LOG_PATH ?? '.local/automation/executions.jsonl')
    this.webhookUrl = options.webhookUrl ?? process.env.AUTOMATION_WEBHOOK_URL ?? 'http://127.0.0.1:5678/webhook/helpdesk-ticket-created'
    this.providerMode = options.providerMode ?? process.env.AI_PROVIDER ?? 'demo'
    this.allowSimulated = options.allowSimulated ?? process.env.AUTOMATION_ALLOW_SIMULATED === '1'
    this.fetcher = options.fetcher ?? fetch
    this.loadLog()
  }

  private loadLog() {
    let raw: string
    try { raw = readFileSync(this.logPath, 'utf8') }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
      throw error
    }
    for (const line of raw.split('\n').filter(Boolean)) {
      const record = JSON.parse(line) as Job
      if (typeof record.ticketId !== 'string' || typeof record.fingerprint !== 'string' ||
        !['processing', 'completed', 'failed'].includes(record.status)) throw new Error('automation_log_corrupt')
      this.jobs.set(record.ticketId, { ticketId: record.ticketId, fingerprint: record.fingerprint,
        sourceUpdatedAt: record.sourceUpdatedAt, attempts: record.attempts,
        status: record.status === 'processing' ? 'failed' : record.status,
        ...(record.status === 'processing' ? { error: 'interrupted' as const } : record.error ? { error: record.error } : {}),
      })
    }
  }

  private log(job: Job) {
    try {
      mkdirSync(dirname(this.logPath), { recursive: true })
      appendFileSync(this.logPath, JSON.stringify({
        ticketId: job.ticketId, fingerprint: job.fingerprint, sourceUpdatedAt: job.sourceUpdatedAt,
        status: job.status, attempts: job.attempts, error: job.error, at: new Date().toISOString(),
      }) + '\n', { encoding: 'utf8', mode: 0o600 })
    } catch { throw new AutomationError('log_unavailable') }
  }

  private view(job: Job): AutomationJobResponse {
    return { kind: 'helpdesk-automation-job', schemaVersion: 1, ticketId: job.ticketId,
      sourceUpdatedAt: job.sourceUpdatedAt, status: job.status, attempts: job.attempts,
      ...(job.result ? { result: job.result } : {}), ...(job.error ? { error: job.error } : {}),
    }
  }

  get(ticketId: string) {
    const job = this.jobs.get(ticketId)
    return job ? this.view(job) : null
  }

  submit(value: unknown, retryTicketId?: string): AutomationJobResponse {
    if (this.providerMode !== 'ollama' && !(this.providerMode === 'demo' && this.allowSimulated)) {
      throw new AutomationError('not_configured')
    }
    const url = new URL(this.webhookUrl)
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1') throw new AutomationError('not_configured')
    if (!isValidAnalysisInput(value) || value.dataset !== 'live' || value.tickets[0]?.origin !== 'user') throw new AutomationError('invalid_request')
    const input = value
    const ticket = input.tickets[0]!
    if (retryTicketId !== undefined && ticket.id !== retryTicketId) throw new AutomationError('invalid_request')
    const fingerprint = fingerprintOf(input)
    const existing = this.jobs.get(ticket.id)
    if (existing) {
      if (existing.fingerprint !== fingerprint) throw new AutomationError('conflict')
      if (retryTicketId !== undefined && existing.status !== 'failed') throw new AutomationError('not_retryable')
      if (retryTicketId === undefined) return this.view(existing)
      const previousAttempts = existing.attempts
      const previousError = existing.error
      existing.status = 'processing'
      existing.error = undefined
      existing.attempts += 1
      try { this.log(existing) }
      catch (error) {
        existing.status = 'failed'
        existing.error = previousError
        existing.attempts = previousAttempts
        throw error
      }
      void this.run(existing, input)
      return this.view(existing)
    }
    if (retryTicketId !== undefined) throw new AutomationError('not_found')
    const job: Job = { ticketId: ticket.id, sourceUpdatedAt: ticket.updatedAt, fingerprint,
      status: 'processing', attempts: 1 }
    this.log(job)
    this.jobs.set(ticket.id, job)
    void this.run(job, input)
    return this.view(job)
  }

  private async run(job: Job, input: AiInput) {
    try {
      let response: Response
      try {
        response = await this.fetcher(this.webhookUrl, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input), signal: AbortSignal.timeout(90000),
        })
      } catch { throw new AutomationError('not_configured') }
      if (!response.ok) throw new AutomationError('not_retryable')
      let payload: unknown
      try {
        if (Number(response.headers.get('content-length') ?? 0) > 65536) throw new Error('oversized_result')
        const raw = await response.text()
        if (Buffer.byteLength(raw) > 65536) throw new Error('oversized_result')
        payload = JSON.parse(raw) as unknown
      } catch { throw new AutomationError('invalid_request') }
      if (!isAiAnalysisResponse(payload, new Set(input.categories.map((item) => item.id))) || payload.mode !== this.providerMode) {
        throw new AutomationError('invalid_request')
      }
      job.result = payload
      job.status = 'completed'
    } catch (error) {
      job.status = 'failed'
      job.error = error instanceof AutomationError ?
        error.code === 'not_configured' ? 'workflow_unavailable' : error.code === 'not_retryable' ? 'workflow_failed' : 'invalid_result' : 'workflow_unavailable'
    }
    try { this.log(job) }
    catch { job.status = 'failed'; job.result = undefined; job.error = 'log_unavailable' }
  }
}
