import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { isAiInput, isAiResults, createAiInput } from '../../src/domain/aiContract'
import { parseCsv, mapCsv, csvFields } from '../../src/services/csvService'
import { parseTicketJson } from '../../src/services/jsonService'
import { prepareImport } from '../../src/domain/importValidation'
import { HelpdeskStore } from '../../src/services/helpdeskStore'
import { sampleExchange } from '../../src/domain/samples'
import { createTicketExchange } from '../../src/domain/exportData'
import { isRecord } from '../../src/domain/dataLimits'

const read = (file: string) => readFileSync(`docs/${file}`, 'utf8')
const json = (file: string): unknown => JSON.parse(read(file)) as unknown
const ajv = new Ajv2020({ strict: true, strictTypes: false, allErrors: true })
addFormats(ajv)
const inputSchema = ajv.compile(json('schemas/ai-input-v1.schema.json') as object)
const resultSchema = ajv.compile(json('schemas/ai-results-v1.schema.json') as object)
const data = () => {
  const entries = new Map<string, string>()
  const store = new HelpdeskStore({ getItem: (key) => entries.get(key) ?? null, setItem: (key, value) => { entries.set(key, value) } })
  store.saveWorkspace({ organizationName: 'Fictional Example', workspaceName: 'Support', templateId: 'it-services' })
  return store.getSnapshot().data
}

describe('documented contracts and fictional fixtures', () => {
  it('validates the AI input fixture with both its JSON Schema and runtime guard', () => {
    const value = json('examples/ai-input.json')
    expect(inputSchema(value), JSON.stringify(inputSchema.errors)).toBe(true)
    expect(isAiInput(value)).toBe(true)
  })
  it('validates the future results fixture without generating or executing any recommendation', () => {
    const value = json('examples/ai-results.json')
    expect(resultSchema(value), JSON.stringify(resultSchema.errors)).toBe(true)
    expect(isAiResults(value)).toBe(true)
  })
  it('documents a valid importable JSON file with preserved identifiers and notes', () => {
    const document = parseTicketJson(read('examples/tickets.json'))
    const review = prepareImport(document, data())
    expect(review.rows).toHaveLength(1)
    expect(review.rows[0]?.issues).toEqual([])
  })
  it('documents a valid multilingual CSV with multiline quoted content and field mapping', () => {
    const document = parseCsv(read('examples/tickets.csv'))
    const mapped = mapCsv(document, Object.fromEntries(csvFields.map((field) => [field, document.headers.includes(field) ? field : ''])))
    expect(prepareImport(mapped, data()).rows[0]?.issues).toEqual([])
    expect(document.rows[0]?.description).toContain('\n')
    expect(document.rows[0]?.description).toContain('🔧')
  })
  it('validates real application AI projections against the documented schema', () => {
    const source = data()
    const sample = sampleExchange().tickets[0]
    if (!sample?.requesterName || !sample.notes) throw new Error('fixture')
    source.tickets = [{ ...sample, requesterName: sample.requesterName, notes: sample.notes.map((note) => ({ ...note, author: note.author ?? 'Operator' })) }]
    for (const includeNotes of [false, true]) for (const excludePersonal of [false, true]) {
      const value = createAiInput(createTicketExchange(source, source.tickets, { includeNotes, excludePersonal }), 'fr')
      expect(isAiInput(value)).toBe(true)
      expect(inputSchema(value), JSON.stringify(inputSchema.errors)).toBe(true)
    }
  })
  it.each(['requester', 'notes', 'organization', 'extra'])('rejects privacy/schema violations: %s', (field) => {
    const value = json('examples/ai-input.json')
    if (!isRecord(value) || !Array.isArray(value.tickets) || !isRecord(value.tickets[0]) || !isRecord(value.workspace)) throw new Error('fixture')
    if (field === 'requester') value.tickets[0].requesterName = 'Not allowed by this privacy mode'
    if (field === 'notes') value.tickets[0].notes = []
    if (field === 'organization') value.workspace.organizationName = 'Not allowed by this privacy mode'
    if (field === 'extra') value.execute = 'must never be interpreted'
    expect(isAiInput(value)).toBe(false)
    expect(inputSchema(value)).toBe(false)
  })
  it.each([false, null, 'true'])('requires a literal human review flag, not %s', (humanReviewRequired) => {
    const value = json('examples/ai-results.json')
    if (!isRecord(value) || !Array.isArray(value.results) || !isRecord(value.results[0])) throw new Error('fixture')
    value.results[0].humanReviewRequired = humanReviewRequired
    expect(isAiResults(value)).toBe(false)
    expect(resultSchema(value)).toBe(false)
  })
  it('rejects a ticket listed as its own duplicate under different UUID letter case', () => {
    const value = json('examples/ai-results.json')
    if (!isRecord(value) || !Array.isArray(value.results) || !isRecord(value.results[0])) throw new Error('fixture')
    value.results[0].ticketId = 'abcdefab-cdef-4abc-8def-abcdefabcdef'
    value.results[0].possibleDuplicateTicketIds = ['ABCDEFAB-CDEF-4ABC-8DEF-ABCDEFABCDEF']
    expect(isAiResults(value)).toBe(false)
  })
})
