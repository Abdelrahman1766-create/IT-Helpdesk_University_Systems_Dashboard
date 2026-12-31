import Ajv from 'ajv'
import type { TicketPriority } from '../types/ticket'
import { isKnowledgeSource, KNOWLEDGE_LIMITS, type KnowledgeSource } from './knowledge'

export interface AiTicketAnalysis {
  summary: string
  suggestedPriority?: TicketPriority
  suggestedCategory?: string
  suggestedSolution: string
  suggestedResponse: string
  explanation: string
  confidence: number
  humanReviewRequired: true
  sourceEvidence?: { documentId: string; chunkId: string; quote: string }
}

export interface AiAnalysisResponse {
  kind: 'helpdesk-ai-ticket-analysis'
  schemaVersion: 1
  mode: 'demo' | 'ollama' | 'gemini'
  model: string
  analysis: AiTicketAnalysis
  sources?: KnowledgeSource[]
  knowledgeUnavailable?: true
}

export const aiTicketAnalysisSchema = {
  type: 'object', additionalProperties: false,
  required: ['summary', 'suggestedSolution', 'suggestedResponse', 'explanation', 'confidence', 'humanReviewRequired'],
  properties: {
    summary: { type: 'string', minLength: 1, maxLength: 1000 },
    suggestedPriority: { type: 'string', enum: ['low', 'medium', 'high'] },
    suggestedCategory: { type: 'string', pattern: '^[a-z][a-z0-9-]{0,63}$' },
    suggestedSolution: { type: 'string', minLength: 1, maxLength: 5000 },
    suggestedResponse: { type: 'string', minLength: 1, maxLength: 10000 },
    explanation: { type: 'string', minLength: 1, maxLength: 5000 },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    humanReviewRequired: { const: true },
    sourceEvidence: { type: 'object', additionalProperties: false,
      description: 'Include only when the quoted substring from the cited retrieved chunk directly supports suggestedSolution; omit otherwise.',
      required: ['documentId', 'chunkId', 'quote'], properties: {
        documentId: { type: 'string' }, chunkId: { type: 'string' }, quote: { type: 'string', minLength: 12, maxLength: 240 },
      } },
  },
} as const

const validate = new Ajv({ allErrors: false }).compile(aiTicketAnalysisSchema)

export const isAiTicketAnalysis = (value: unknown, categories: ReadonlySet<string>): value is AiTicketAnalysis =>
  validate(value) && (typeof (value as AiTicketAnalysis).suggestedCategory !== 'string' || categories.has((value as AiTicketAnalysis).suggestedCategory!))

export const isAiAnalysisResponse = (value: unknown, categories: ReadonlySet<string>): value is AiAnalysisResponse => {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return Object.keys(record).every((key) => ['kind', 'schemaVersion', 'mode', 'model', 'analysis', 'sources', 'knowledgeUnavailable'].includes(key)) &&
    record.kind === 'helpdesk-ai-ticket-analysis' && record.schemaVersion === 1 &&
    ['demo', 'ollama', 'gemini'].includes(String(record.mode)) && typeof record.model === 'string' && record.model.length <= 120 &&
    (record.sources === undefined || (record.mode === 'ollama' && Array.isArray(record.sources) && record.sources.length <= KNOWLEDGE_LIMITS.sources &&
      record.sources.every(isKnowledgeSource) && new Set(record.sources.map((source: KnowledgeSource) => `${source.documentId}:${source.chunkId}`)).size === record.sources.length)) &&
    (record.knowledgeUnavailable === undefined || (record.mode === 'ollama' && record.knowledgeUnavailable === true)) &&
    isAiTicketAnalysis(record.analysis, categories) &&
    (!(record.analysis as AiTicketAnalysis).sourceEvidence || (record.mode === 'ollama' &&
      (record.sources as KnowledgeSource[] | undefined)?.some((source) =>
        source.documentId === (record.analysis as AiTicketAnalysis).sourceEvidence?.documentId &&
        source.chunkId === (record.analysis as AiTicketAnalysis).sourceEvidence?.chunkId &&
        source.excerpt.includes((record.analysis as AiTicketAnalysis).sourceEvidence!.quote)) === true))
}
