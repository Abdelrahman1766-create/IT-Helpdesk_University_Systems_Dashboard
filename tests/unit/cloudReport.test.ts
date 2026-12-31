import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { sanitizePlaywrightResults, summarizePlaywright } from '../cloud/summarize-playwright'

describe('cloud browser report sanitization', () => {
  it('counts outcomes and reports only static test names and safe stack locations', () => {
    const raw = { config: { rootDir: '/home/runner/work/example/example/tests/e2e', env: { GEMINI_API_KEY: 'should-never-leak' } },
      stats: { duration: 123 }, suites: [{ title: 'Sensitive title', specs: [
      { title: 'Ticket description with personal data', tests: [{ projectName: 'ar-mobile-dark', results: [{ status: 'passed', duration: 123, error: 'secret' }] }] },
      { file: 'ai.spec.ts', line: 12, title: 'AI demo analysis requires explicit review before any ticket change',
        tests: [{ projectName: 'fr-desktop-dark', results: [{ status: 'failed', errors: [{
          message: 'expect(locator) failed for private requester Jane Example; GEMINI_API_KEY=should-never-leak test@example.com',
          stack: 'at /runner/tests/e2e/ai.spec.ts:31:5\n at /Users/private/path/secret.ts:3:4',
        }], stdout: [{ text: 'private output' }], attachments: [{ body: 'private-image-data', path: '/home/runner/work/example/example/test-results/image.png' }] }] }] },
    ] }] }
    const summary = summarizePlaywright(raw)
    expect(summary).toMatchObject({ inference: 'simulated-browser-responses', total: 2, passed: 1, failed: 1,
      failures: [{ project: 'fr-desktop-dark', test: 'AI demo analysis requires explicit review before any ticket change',
        file: 'ai.spec.ts', line: 12, errorKind: 'assertion', frames: ['ai.spec.ts:31:5'] }] })
    expect(JSON.stringify(summary)).not.toMatch(/Sensitive|personal|secret|Jane|private|\/runner|\/Users/)
    const details = sanitizePlaywrightResults(raw)
    const output = JSON.stringify(details)
    expect(details).toMatchObject({ suites: [{ specs: [
      {}, { file: 'ai.spec.ts', line: 12, title: 'AI demo analysis requires explicit review before any ticket change',
        tests: [{ projectName: 'fr-desktop-dark', results: [{ status: 'failed', errors: [{ message: expect.stringContaining('expect(locator) failed'),
          stack: expect.stringContaining('tests/e2e/ai.spec.ts:31:5') }] }] }] },
    ] }] })
    expect(output).not.toContain('should-never-leak')
    expect(output).not.toContain('test@example.com')
    expect(output).not.toContain('private-image-data')
    expect(output).not.toContain('private output')
    expect(output).not.toContain('/runner/')
    expect(output).not.toContain('/Users/private/')
    expect(details).toMatchObject({ config: { env: '[REDACTED_ENV]' }, stats: { duration: 123 } })
  })

  it('uses the singular Playwright error when errors is absent and keeps every attempt', () => {
    const raw = { suites: [{ file: 'knowledge.spec.ts', specs: [{ file: 'knowledge.spec.ts', line: 15,
      title: 'knowledge articles can be added, found, previewed and deleted without changing tickets',
      tests: [{ projectName: 'en-desktop-light', status: 'unexpected', results: [
        { status: 'failed', retry: 0, error: { message: 'page.goto failed', stack: 'at knowledge.spec.ts:29:7' } },
        { status: 'passed', retry: 1, duration: 123 },
      ] }] }] }] }
    const details = sanitizePlaywrightResults(raw) as { suites: Array<{ specs: Array<{ tests: Array<{ results: unknown[] }> }> }> }
    expect(details.suites[0]?.specs[0]?.tests[0]?.results).toHaveLength(2)
    expect(summarizePlaywright(raw)).toMatchObject({ total: 1, passed: 1, failed: 0 })
    raw.suites[0]!.specs[0]!.tests[0]!.results.pop()
    expect(summarizePlaywright(raw)).toMatchObject({ total: 1, passed: 0, failed: 1,
      failures: [{ test: 'knowledge articles can be added, found, previewed and deleted without changing tickets',
        file: 'knowledge.spec.ts', line: 15, errorKind: 'navigation_or_network', frames: ['knowledge.spec.ts:29:7'] }] })
  })

  it('rejects malformed reporter data', () => {
    expect(() => summarizePlaywright({})).toThrow('invalid_playwright_report')
  })

  it('uploads the sanitized full test-result tree but not the raw reporter file', () => {
    const workflow = readFileSync('.github/workflows/cloud-integration.yml', 'utf8')
    expect(workflow).toContain('reports/browser.json reports/browser-results.json')
    expect(workflow).toContain('reports/browser-results.json')
    expect(workflow).not.toMatch(/^\s+reports\/playwright-raw\.json\s*$/mu)
  })
})
