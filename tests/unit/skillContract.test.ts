import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { isAiInput, isAiResults } from '../../src/domain/aiContract'
import { validateInput, validateResults } from '../../skills/helpdesk-ticket-review/scripts/contract.mjs'

const root = 'skills/helpdesk-ticket-review'
const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8')) as unknown

describe('standalone Phase 4 skill compatibility with the actual Phase 3 contract', () => {
  it.each(['ai-input', 'ai-results'])('ships an unchanged %s schema snapshot', (name) => {
    expect(read(`${root}/schemas/${name}-v1.schema.json`)).toEqual(read(`docs/schemas/${name}-v1.schema.json`))
  })
  it.each(['en', 'ar', 'ru', 'fr'])('validates %s analysis with both implementations and preserves input', (language) => {
    const input = read(`${root}/examples/${language}.input.json`)
    const output = read(`${root}/examples/${language}.results.json`)
    const before = JSON.stringify(input)
    expect(isAiInput(input)).toBe(true)
    if (!isAiInput(input)) throw new Error('Invalid input fixture')
    expect(isAiResults(output, new Set(input.tickets.map((t) => t.id)), new Set(input.categories.map((c) => c.id)), new Set(input.departments.map((d) => d.id)))).toBe(true)
    expect(() => validateInput(input)).not.toThrow()
    expect(() => validateResults(input, output)).not.toThrow()
    expect(JSON.stringify(input)).toBe(before)
  })
  it('keeps the previous Phase 3 input fixture compatible', () => {
    const input = read('docs/examples/ai-input.json')
    expect(isAiInput(input)).toBe(true)
    expect(() => validateInput(input)).not.toThrow()
  })
  it('shares UTF-16 length and timestamp restrictions with the runtime guard', () => {
    const input = read(`${root}/examples/en.input.json`)
    if (!isAiInput(input)) throw new Error('Invalid input fixture')
    input.tickets[0]!.title = '\u{1f527}'.repeat(501)
    expect(isAiInput(input)).toBe(false)
    expect(() => validateInput(input)).toThrow()
    input.tickets[0]!.title = 'Fictional title'
    input.exportedAt = '2026-12-22T09:00:00.1234Z'
    expect(isAiInput(input)).toBe(false)
    expect(() => validateInput(input)).toThrow()
  })
})
