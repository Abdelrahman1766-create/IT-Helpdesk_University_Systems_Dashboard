import { describe, expect, it } from 'vitest'
import { createProfessionalDemo } from '../../src/data/professionalDemo'
import { workspaceTemplates } from '../../src/domain/workspace'
import { isTicket } from '../../src/domain/validation'
import { supportedLocales } from '../../src/types/locale'
import { sampleExchange } from '../../src/domain/samples'

const factory = () => {
  let index = 0
  return () => `${(++index).toString(16).padStart(8, '0')}-0000-4000-8000-000000000000`
}
describe('professional fictional demo packs', () => {
  for (const locale of supportedLocales) for (const template of workspaceTemplates) it(`${locale}: ${template.id} has 20 complete, varied and reproducible tickets`, async () => {
    const options = { now: new Date('2026-12-22T12:00:00.000Z'), idFactory: factory() }
    const tickets = await createProfessionalDemo(template.id, locale, [], options)
    const repeated = await createProfessionalDemo(template.id, locale, [], { ...options, idFactory: factory() })
    expect(tickets).toEqual(repeated)
    expect(tickets).toHaveLength(20)
    expect(tickets.every(isTicket)).toBe(true)
    expect(tickets.every((ticket) => ticket.origin === 'demo')).toBe(true)
    expect(new Set(tickets.map((ticket) => ticket.title)).size).toBe(20)
    expect(new Set(tickets.map((ticket) => ticket.category)).size).toBe(template.categoryIds.length)
    expect(new Set(tickets.map((ticket) => ticket.priority)).size).toBe(3)
    expect(new Set(tickets.map((ticket) => ticket.status)).size).toBe(3)
    expect(new Set(tickets.map((ticket) => ticket.createdAt)).size).toBe(20)
    expect(tickets.some((ticket) => ticket.notes.length === 0)).toBe(true)
    expect(tickets.some((ticket) => ticket.notes.length > 1)).toBe(true)
    const ids = tickets.flatMap((ticket) => [ticket.id, ...ticket.notes.map((note) => note.id)])
    expect(new Set(ids).size).toBe(ids.length)
    expect(tickets.every((ticket) => Date.parse(ticket.createdAt) <= Date.parse(ticket.updatedAt) && Date.parse(ticket.updatedAt) <= options.now.getTime())).toBe(true)
    expect(tickets.every((ticket) => ticket.notes.every((note) => Date.parse(note.createdAt) >= Date.parse(ticket.createdAt) && Date.parse(note.createdAt) <= Date.parse(ticket.updatedAt)))).toBe(true)
  })
  it('does not mutate existing working records or reuse their identities', async () => {
    const source = sampleExchange().tickets[0]
    if (!source || !source.requesterName || !source.notes) throw new Error('fixture')
    const existing = { ...source, requesterName: source.requesterName, notes: source.notes.map((note) => ({ ...note, author: note.author ?? 'Operator' })) }
    const raw = JSON.stringify(existing)
    const tickets = await createProfessionalDemo('university', 'ar', [existing])
    expect(JSON.stringify(existing)).toBe(raw)
    expect(tickets.some((ticket) => ticket.id === existing.id)).toBe(false)
  })
})
