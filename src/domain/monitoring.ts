export type AiProvider = 'demo' | 'ollama' | 'gemini'
export type MonitoringDataset = 'live' | 'demo'
export type RetrievalOutcome = 'retrieved' | 'no-match' | 'unavailable' | 'not-applicable'

export interface MonitoringBucket {
  requests: number
  successes: number
  failures: number
  durationMs: number
  providers: Record<AiProvider, number>
  providerStats: Record<AiProvider, { successes: number; failures: number; durationMs: number }>
  retrieval: Record<RetrievalOutcome, number>
  withheldCategory: number
  feedback: { accepted: number; rejected: number; categoryCorrections: number; priorityCorrections: number }
  feedbackByProvider: Record<AiProvider, { accepted: number; rejected: number; categoryCorrections: number; priorityCorrections: number }>
}

export interface MonitoringSnapshot {
  kind: 'helpdesk-ai-monitoring'
  schemaVersion: 1
  live: MonitoringBucket
  demo: MonitoringBucket
}

export interface FeedbackEvent {
  eventId: string
  dataset: MonitoringDataset
  provider: AiProvider
  decision: 'accepted' | 'rejected'
  categoryCorrected: boolean
  priorityCorrected: boolean
}

export const emptyMonitoringBucket = (): MonitoringBucket => ({
  requests: 0, successes: 0, failures: 0, durationMs: 0,
  providers: { demo: 0, ollama: 0, gemini: 0 },
  providerStats: { demo: { successes: 0, failures: 0, durationMs: 0 }, ollama: { successes: 0, failures: 0, durationMs: 0 }, gemini: { successes: 0, failures: 0, durationMs: 0 } },
  retrieval: { retrieved: 0, 'no-match': 0, unavailable: 0, 'not-applicable': 0 },
  withheldCategory: 0,
  feedback: { accepted: 0, rejected: 0, categoryCorrections: 0, priorityCorrections: 0 },
  feedbackByProvider: { demo: { accepted: 0, rejected: 0, categoryCorrections: 0, priorityCorrections: 0 },
    ollama: { accepted: 0, rejected: 0, categoryCorrections: 0, priorityCorrections: 0 },
    gemini: { accepted: 0, rejected: 0, categoryCorrections: 0, priorityCorrections: 0 } },
})

const keysOnly = (value: Record<string, unknown>, keys: readonly string[]) => Object.keys(value).every((key) => keys.includes(key))
const nonnegative = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const counters = (value: unknown, keys: readonly string[]) => isRecord(value) && keysOnly(value, keys) &&
  keys.every((key) => nonnegative(value[key]))
const isBucket = (value: unknown): value is MonitoringBucket => isRecord(value) &&
  keysOnly(value, ['requests', 'successes', 'failures', 'durationMs', 'providers', 'providerStats', 'retrieval', 'withheldCategory', 'feedback', 'feedbackByProvider']) &&
  ['requests', 'successes', 'failures', 'durationMs', 'withheldCategory'].every((key) => nonnegative(value[key])) &&
  value.requests === Number(value.successes) + Number(value.failures) &&
  counters(value.providers, ['demo', 'ollama', 'gemini']) &&
  isRecord(value.providerStats) && keysOnly(value.providerStats, ['demo', 'ollama', 'gemini']) &&
  ['demo', 'ollama', 'gemini'].every((provider) => counters((value.providerStats as Record<string, unknown>)[provider], ['successes', 'failures', 'durationMs'])) &&
  counters(value.retrieval, ['retrieved', 'no-match', 'unavailable', 'not-applicable']) &&
  counters(value.feedback, ['accepted', 'rejected', 'categoryCorrections', 'priorityCorrections']) &&
  isRecord(value.feedbackByProvider) && keysOnly(value.feedbackByProvider, ['demo', 'ollama', 'gemini']) &&
  ['demo', 'ollama', 'gemini'].every((provider) => counters((value.feedbackByProvider as Record<string, unknown>)[provider], ['accepted', 'rejected', 'categoryCorrections', 'priorityCorrections'])) &&
  ['demo', 'ollama', 'gemini'].reduce((sum, provider) => sum + Number((value.providers as Record<string, unknown>)[provider]), 0) === value.requests &&
  ['demo', 'ollama', 'gemini'].every((provider) => {
    const stats = (value.providerStats as Record<string, Record<string, number>>)[provider]!
    return stats.successes! + stats.failures! === (value.providers as Record<string, number>)[provider]
  }) &&
  ['demo', 'ollama', 'gemini'].reduce((sum, provider) => sum + (value.providerStats as Record<string, Record<string, number>>)[provider]!.durationMs!, 0) === value.durationMs &&
  ['retrieved', 'no-match', 'unavailable', 'not-applicable'].reduce((sum, key) => sum + Number((value.retrieval as Record<string, unknown>)[key]), 0) === value.successes &&
  Number(value.withheldCategory) <= Number(value.successes) &&
  ['categoryCorrections', 'priorityCorrections'].every((key) => Number((value.feedback as Record<string, unknown>)[key]) <= Number((value.feedback as Record<string, unknown>).accepted)) &&
  ['accepted', 'rejected', 'categoryCorrections', 'priorityCorrections'].every((key) =>
    ['demo', 'ollama', 'gemini'].reduce((sum, provider) => sum + (value.feedbackByProvider as Record<string, Record<string, number>>)[provider]![key]!, 0) === (value.feedback as Record<string, number>)[key])

export const isMonitoringSnapshot = (value: unknown): value is MonitoringSnapshot => isRecord(value) &&
  keysOnly(value, ['kind', 'schemaVersion', 'live', 'demo']) && value.kind === 'helpdesk-ai-monitoring' &&
  value.schemaVersion === 1 && isBucket(value.live) && isBucket(value.demo)

export const isFeedbackEvent = (value: unknown): value is FeedbackEvent => isRecord(value) &&
  keysOnly(value, ['eventId', 'dataset', 'provider', 'decision', 'categoryCorrected', 'priorityCorrected']) &&
  typeof value.eventId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.eventId) &&
  ['live', 'demo'].includes(String(value.dataset)) && ['demo', 'ollama', 'gemini'].includes(String(value.provider)) &&
  ['accepted', 'rejected'].includes(String(value.decision)) &&
  typeof value.categoryCorrected === 'boolean' && typeof value.priorityCorrected === 'boolean' &&
  (value.decision === 'accepted' || (!value.categoryCorrected && !value.priorityCorrected))

export const averageResponseMs = (bucket: MonitoringBucket) => bucket.requests ? Math.round(bucket.durationMs / bucket.requests) : 0
export const errorRate = (bucket: MonitoringBucket) => bucket.requests ? bucket.failures / bucket.requests : 0
export const acceptanceRate = (bucket: MonitoringBucket) => {
  const reviewed = bucket.feedback.accepted + bucket.feedback.rejected
  return reviewed ? bucket.feedback.accepted / reviewed : 0
}
