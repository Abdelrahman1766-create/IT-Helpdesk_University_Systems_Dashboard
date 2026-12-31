import { readFileSync, writeFileSync } from 'node:fs'

interface BrowserTest { projectName?: string; results?: Array<{ status?: string; duration?: number }> }
interface BrowserSpec { tests?: BrowserTest[] }
interface BrowserSuite { specs?: BrowserSpec[]; suites?: BrowserSuite[] }

export const summarizePlaywright = (value: unknown) => {
  const counts = { passed: 0, failed: 0, skipped: 0 }
  const projects = new Map<string, { passed: number; failed: number; skipped: number }>()
  const visit = (suite: BrowserSuite) => {
    for (const spec of suite.specs ?? []) for (const test of spec.tests ?? []) {
      const name = typeof test.projectName === 'string' && /^[a-z-]{1,40}$/.test(test.projectName) ? test.projectName : 'unknown'
      const project = projects.get(name) ?? { passed: 0, failed: 0, skipped: 0 }
      const results = test.results ?? []
      const outcome = results.some((result) => result.status === 'passed') ? 'passed' :
        results.some((result) => result.status === 'failed' || result.status === 'timedOut' || result.status === 'interrupted') ? 'failed' : 'skipped'
      counts[outcome] += 1
      project[outcome] += 1
      projects.set(name, project)
    }
    for (const child of suite.suites ?? []) visit(child)
  }
  if (!value || typeof value !== 'object' || !Array.isArray((value as { suites?: unknown }).suites)) throw new Error('invalid_playwright_report')
  for (const suite of (value as { suites: BrowserSuite[] }).suites) visit(suite)
  return { kind: 'helpdesk-cloud-browser-summary', schemaVersion: 1, inference: 'simulated-browser-responses',
    total: counts.passed + counts.failed + counts.skipped,
    ...counts, projects: [...projects].map(([name, result]) => ({ name, ...result })) }
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/summarize-playwright.ts')) {
  const [input, output] = process.argv.slice(2)
  if (!input || !output) throw new Error('Input and output paths required')
  try {
    const raw: unknown = JSON.parse(readFileSync(input, 'utf8'))
    writeFileSync(output, JSON.stringify(summarizePlaywright(raw), null, 2))
  } catch {
    writeFileSync(output, JSON.stringify({ kind: 'helpdesk-cloud-browser-summary', schemaVersion: 1,
      inference: 'simulated-browser-responses', status: 'report_unavailable' }, null, 2))
    process.exitCode = 1
  }
}
