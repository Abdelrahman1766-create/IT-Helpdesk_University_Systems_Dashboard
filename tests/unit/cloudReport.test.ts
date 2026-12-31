import { describe, expect, it } from 'vitest'
import { summarizePlaywright } from '../cloud/summarize-playwright'

describe('cloud browser report sanitization', () => {
  it('counts outcomes without retaining test names, errors, or ticket text', () => {
    const raw = { suites: [{ title: 'Sensitive title', specs: [
      { title: 'Ticket description with personal data', tests: [{ projectName: 'ar-mobile-dark', results: [{ status: 'passed', duration: 123, error: 'secret' }] }] },
      { tests: [{ projectName: 'fr-desktop-dark', results: [{ status: 'failed', error: 'raw ticket' }] }] },
    ] }] }
    const summary = summarizePlaywright(raw)
    expect(summary).toMatchObject({ inference: 'simulated-browser-responses', total: 2, passed: 1, failed: 1 })
    expect(JSON.stringify(summary)).not.toMatch(/Sensitive|personal|secret|raw ticket/)
  })

  it('rejects malformed reporter data', () => {
    expect(() => summarizePlaywright({})).toThrow('invalid_playwright_report')
  })
})
