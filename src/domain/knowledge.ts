import { isRecord } from './dataLimits'
import { isTemplateId } from './workspace'
import { supportedLocales, type SupportedLocale } from '../types/locale'
import type { WorkspaceTemplateId } from '../types/workspace'

export const KNOWLEDGE_LIMITS = { documents: 50, title: 120, content: 20000, query: 1000, sources: 3 } as const

export interface KnowledgeCreateInput {
  title: string
  content: string
  language: SupportedLocale
  templateId: WorkspaceTemplateId
  format: 'text' | 'markdown'
  privacyApproved: true
}

export interface KnowledgeDocument extends Omit<KnowledgeCreateInput, 'privacyApproved'> {
  id: string
  createdAt: string
}

export interface KnowledgeSummary extends Omit<KnowledgeDocument, 'content'> {
  length: number
}

export interface KnowledgeSource {
  documentId: string
  chunkId: string
  title: string
  excerpt: string
}

export interface KnowledgeListResponse {
  kind: 'helpdesk-knowledge-list'
  schemaVersion: 1
  documents: KnowledgeSummary[]
}

const keysOnly = (value: Record<string, unknown>, keys: readonly string[]) => Object.keys(value).every((key) => keys.includes(key))
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const locale = (value: unknown): value is SupportedLocale => supportedLocales.some((item) => item === value)
const hasControl = (value: string, allowWhitespace: boolean) => [...value].some((char) => {
  const code = char.charCodeAt(0)
  return code < 32 && (!allowWhitespace || (code !== 9 && code !== 10 && code !== 13))
})

export const isKnowledgeCreateInput = (value: unknown): value is KnowledgeCreateInput =>
  isRecord(value) && keysOnly(value, ['title', 'content', 'language', 'templateId', 'format', 'privacyApproved']) &&
  typeof value.title === 'string' && value.title.trim().length > 0 && value.title.length <= KNOWLEDGE_LIMITS.title && !hasControl(value.title, false) &&
  typeof value.content === 'string' && value.content.trim().length >= 20 && value.content.length <= KNOWLEDGE_LIMITS.content &&
  !hasControl(value.content, true) &&
  locale(value.language) && isTemplateId(value.templateId) && ['text', 'markdown'].includes(String(value.format)) &&
  value.privacyApproved === true

export const isKnowledgeSource = (value: unknown): value is KnowledgeSource =>
  isRecord(value) && keysOnly(value, ['documentId', 'chunkId', 'title', 'excerpt']) &&
  typeof value.documentId === 'string' && uuid.test(value.documentId) &&
  typeof value.chunkId === 'string' && /^\d{1,3}$/.test(value.chunkId) &&
  typeof value.title === 'string' && value.title.length > 0 && value.title.length <= KNOWLEDGE_LIMITS.title &&
  typeof value.excerpt === 'string' && value.excerpt.length > 0 && value.excerpt.length <= 600

export const isKnowledgeListResponse = (value: unknown): value is KnowledgeListResponse =>
  isRecord(value) && keysOnly(value, ['kind', 'schemaVersion', 'documents']) &&
  value.kind === 'helpdesk-knowledge-list' && value.schemaVersion === 1 &&
  Array.isArray(value.documents) && value.documents.length <= KNOWLEDGE_LIMITS.documents &&
  value.documents.every((item: unknown) => isRecord(item) && keysOnly(item, ['id', 'title', 'language', 'templateId', 'format', 'createdAt', 'length']) &&
    typeof item.id === 'string' && uuid.test(item.id) && typeof item.title === 'string' && item.title.length > 0 && item.title.length <= KNOWLEDGE_LIMITS.title &&
    locale(item.language) && isTemplateId(item.templateId) && ['text', 'markdown'].includes(String(item.format)) &&
    typeof item.createdAt === 'string' && !Number.isNaN(Date.parse(item.createdAt)) &&
    typeof item.length === 'number' && item.length >= 20 && item.length <= KNOWLEDGE_LIMITS.content)
