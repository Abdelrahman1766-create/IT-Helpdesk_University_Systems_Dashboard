import { describe, expect, it } from 'vitest'
import { summarizePlaywright } from '../cloud/summarize-playwright'

describe('cloud browser report sanitization', () => {
  it('counts outcomes and reports only static test names and safe stack locations', () => {
    const raw = { suites: [{ title: 'Sensitive title', specs: [
      { title: 'Ticket description with personal data', tests: [{ projectName: 'ar-mobile-dark', results: [{ status: 'passed', duration: 123, error: 'secret' }] }] },
      { file: '/runner/tests/e2e/ai.spec.ts', line: 12, title: 'AI demo analysis requires explicit review before any ticket change',
        tests: [{ projectName: 'fr-desktop-dark', results: [{ status: 'failed', errors: [{
          message: 'expect(locator) failed for private requester Jane Example',
          stack: 'at /runner/tests/e2e/ai.spec.ts:31:5\n at /Users/private/path/secret.ts:3:4',
        }] }] }] },
    ] }] }
    const summary = summarizePlaywright(raw)
    expect(summary).toMatchObject({ inference: 'simulated-browser-responses', total: 2, passed: 1, failed: 1,
      failures: [{ project: 'fr-desktop-dark', test: 'AI demo analysis requires explicit review before any ticket change',
        file: 'ai.spec.ts', line: 12, errorKind: 'assertion', frames: ['ai.spec.ts:31:5'] }] })
    expect(JSON.stringify(summary)).not.toMatch(/Sensitive|personal|secret|Jane|private|\/runner|\/Users/)
  })

  it('rejects malformed reporter data', () => {
    expect(() => summarizePlaywright({})).toThrow('invalid_playwright_report')
  })
})
