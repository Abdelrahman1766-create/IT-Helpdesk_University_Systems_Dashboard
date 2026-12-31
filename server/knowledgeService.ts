import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { isKnowledgeCreateInput, KNOWLEDGE_LIMITS, type KnowledgeCreateInput, type KnowledgeDocument, type KnowledgeSource, type KnowledgeSummary } from '../src/domain/knowledge'
import type { WorkspaceTemplateId } from '../src/types/workspace'

export class KnowledgeError extends Error {
  readonly code: 'invalid_request' | 'limit_reached' | 'not_found' | 'storage_unavailable'
  constructor(code: KnowledgeError['code']) { super(code); this.code = code }
}

const normalize = (value: string) => value.toLocaleLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/ё/gu, 'е').replace(/ى/gu, 'ي')
const stopwords = new Set('a an and are as at de des du en et for from in is la le les of on or the to un une with и в на по с от для как это что не или из من في على الى عن مع هذا هذه الذي التي و او ال'.split(' '))
export const knowledgeTokens = (value: string) => (normalize(value).match(/[\p{L}\p{N}]+/gu) ?? [])
  .filter((token) => token.length > 1 && !stopwords.has(token))

export const chunkKnowledge = (content: string) => {
  const words = content.trim().split(/\s+/u)
  const chunks: string[] = []
  let start = 0
  while (start < words.length) {
    let end = start
    let length = 0
    while (end < words.length && length + words[end]!.length + 1 <= 550) {
      length += words[end]!.length + 1
      end += 1
    }
    if (end === start) end += 1
    chunks.push(words.slice(start, end).join(' '))
    if (end === words.length) break
    start = Math.max(start + 1, end - 12)
  }
  return chunks
}

const isStoredDocument = (value: unknown): value is KnowledgeDocument => {
  if (!value || typeof value !== 'object') return false
  const doc = value as Record<string, unknown>
  return isKnowledgeCreateInput({ title: doc.title, content: doc.content, language: doc.language,
    templateId: doc.templateId, format: doc.format, privacyApproved: true }) &&
    typeof doc.id === 'string' && /^[0-9a-f-]{36}$/i.test(doc.id) &&
    typeof doc.createdAt === 'string' && !Number.isNaN(Date.parse(doc.createdAt))
}

export class KnowledgeService {
  private readonly path: string
  private documents: KnowledgeDocument[]
  private readonly loadFailed: boolean

  constructor(path = process.env.KNOWLEDGE_STORE_PATH ?? '.local/knowledge/documents.json') {
    this.path = resolve(path)
    try {
      const loaded: unknown = JSON.parse(readFileSync(this.path, 'utf8'))
      if (!Array.isArray(loaded) || loaded.length > KNOWLEDGE_LIMITS.documents || !loaded.every(isStoredDocument) ||
        new Set(loaded.map((item: KnowledgeDocument) => item.id)).size !== loaded.length) throw new Error('knowledge_store_corrupt')
      this.documents = loaded
      this.loadFailed = false
    } catch (error) {
      this.documents = []
      this.loadFailed = (error as NodeJS.ErrnoException).code !== 'ENOENT'
    }
  }

  private assertAvailable() {
    if (this.loadFailed) throw new KnowledgeError('storage_unavailable')
  }

  private save(documents: KnowledgeDocument[]) {
    const temporary = `${this.path}.${randomUUID()}.tmp`
    try {
      mkdirSync(dirname(this.path), { recursive: true })
      writeFileSync(temporary, JSON.stringify(documents), { encoding: 'utf8', mode: 0o600, flag: 'wx' })
      renameSync(temporary, this.path)
    } catch {
      try { rmSync(temporary, { force: true }) } catch { /* Preserve the original storage error. */ }
      throw new KnowledgeError('storage_unavailable')
    }
  }

  list(templateId: WorkspaceTemplateId): KnowledgeSummary[] {
    this.assertAvailable()
    return this.documents.filter((doc) => doc.templateId === templateId)
      .map(({ content, ...doc }) => ({ ...doc, length: content.length }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  get(id: string, templateId: WorkspaceTemplateId) {
    this.assertAvailable()
    return this.documents.find((doc) => doc.id === id && doc.templateId === templateId) ?? null
  }

  add(value: unknown): KnowledgeSummary {
    this.assertAvailable()
    if (!isKnowledgeCreateInput(value) || value.content.trim().split(/\s+/u).some((word) => word.length > 550)) {
      throw new KnowledgeError('invalid_request')
    }
    if (this.documents.length >= KNOWLEDGE_LIMITS.documents) throw new KnowledgeError('limit_reached')
    const input = value as KnowledgeCreateInput
    const doc: KnowledgeDocument = { title: input.title.trim(), content: input.content.trim(), language: input.language,
      templateId: input.templateId, format: input.format, id: randomUUID(), createdAt: new Date().toISOString() }
    this.save([...this.documents, doc])
    this.documents.push(doc)
    const { content, ...summary } = doc
    return { ...summary, length: content.length }
  }

  remove(id: string, templateId: WorkspaceTemplateId) {
    this.assertAvailable()
    const next = this.documents.filter((doc) => doc.id !== id || doc.templateId !== templateId)
    if (next.length === this.documents.length) throw new KnowledgeError('not_found')
    this.save(next)
    this.documents = next
  }

  search(query: string, templateId: WorkspaceTemplateId, limit = KNOWLEDGE_LIMITS.sources): KnowledgeSource[] {
    this.assertAvailable()
    if (query.length > KNOWLEDGE_LIMITS.query || limit < 1 || limit > 10) throw new KnowledgeError('invalid_request')
    const terms = [...new Set(knowledgeTokens(query))]
    if (!terms.length) return []
    const entries = this.documents.filter((doc) => doc.templateId === templateId)
      .flatMap((doc) => chunkKnowledge(doc.content).map((text, index) => ({ doc, text, index,
        tokens: knowledgeTokens(`${doc.title} ${text}`) })))
    if (!entries.length) return []
    const frequencies = new Map(terms.map((term) => [term, entries.filter((entry) => entry.tokens.includes(term)).length]))
    return entries.map((entry) => {
      const titleTerms = new Set(knowledgeTokens(entry.doc.title))
      const counts = new Map<string, number>()
      for (const token of entry.tokens) counts.set(token, (counts.get(token) ?? 0) + 1)
      const matched = terms.filter((term) => counts.has(term))
      const score = matched.reduce((sum, term) => sum +
        Math.log(1 + (entries.length + 1) / (1 + (frequencies.get(term) ?? 0))) *
        (1 + Math.min(counts.get(term) ?? 0, 3) * 0.25 + (titleTerms.has(term) ? 1.5 : 0)), 0)
      return { entry, score, matched }
    }).filter(({ matched }) => matched.length >= 2 || matched.some((term) => term.length >= 5))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ entry }) => ({ documentId: entry.doc.id, chunkId: String(entry.index),
        title: entry.doc.title, excerpt: entry.text.slice(0, 550) }))
  }
}
