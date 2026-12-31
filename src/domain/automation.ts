import { isAiAnalysisResponse, type AiAnalysisResponse } from './aiAnalysis'
import { uuidPattern } from './tickets'

export type AutomationStatus = 'processing' | 'completed' | 'failed'
export type AutomationFailure = 'workflow_unavailable' | 'workflow_failed' | 'invalid_result' | 'interrupted' | 'log_unavailable'

export interface AutomationJobResponse {
  kind: 'helpdesk-automation-job'
  schemaVersion: 1
  ticketId: string
  sourceUpdatedAt: string
  status: AutomationStatus
  attempts: number
  result?: AiAnalysisResponse
  error?: AutomationFailure
}

export const isAutomationJobResponse = (value: unknown, categories: ReadonlySet<string>): value is AutomationJobResponse => {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return Object.keys(record).every((key) => ['kind', 'schemaVersion', 'ticketId', 'sourceUpdatedAt', 'status', 'attempts', 'result', 'error'].includes(key)) &&
    record.kind === 'helpdesk-automation-job' && record.schemaVersion === 1 &&
    typeof record.ticketId === 'string' && uuidPattern.test(record.ticketId) &&
    typeof record.sourceUpdatedAt === 'string' && Number.isFinite(Date.parse(record.sourceUpdatedAt)) &&
    ['processing', 'completed', 'failed'].includes(String(record.status)) &&
    typeof record.attempts === 'number' && Number.isInteger(record.attempts) && record.attempts >= 1 &&
    (record.result === undefined || isAiAnalysisResponse(record.result, categories)) &&
    (record.error === undefined || ['workflow_unavailable', 'workflow_failed', 'invalid_result', 'interrupted', 'log_unavailable'].includes(String(record.error)))
}
