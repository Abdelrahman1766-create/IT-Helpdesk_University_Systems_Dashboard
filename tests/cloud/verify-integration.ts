import { readFileSync, writeFileSync } from 'node:fs'
import { ungroundedSolution } from '../../server/aiService'
import { isAiAnalysisResponse } from '../../src/domain/aiAnalysis'
import type { AiInput } from '../../src/domain/aiContract'
import { scoreEvaluation, type EvaluationCase, type EvaluationPrediction } from '../../src/domain/aiEvaluation'
import { isAutomationJobResponse, type AutomationJobResponse } from '../../src/domain/automation'
import { isKnowledgeListResponse } from '../../src/domain/knowledge'
import { isMonitoringSnapshot } from '../../src/domain/monitoring'
import { startOllamaService, stopOllamaService, verifyOllamaService } from './ollama-runtime'
import { measureResources } from './resources'

const output = process.argv[2]
if (!output) throw new Error('Report path required')
if (process.env.GITHUB_ACTIONS !== 'true' || process.env.RUNNER_OS !== 'Linux' || process.env.AI_PROVIDER !== 'ollama' ||
  !process.env.RUNNER_TEMP || !process.env.AUTOMATION_LOG_PATH) {
  throw new Error('Real cloud verification requires GitHub Actions Linux and AI_PROVIDER=ollama')
}

const baseUrl = 'http://127.0.0.1:8787'
const model = 'qwen3:1.7b'
const base = JSON.parse(readFileSync('docs/examples/ai-input.json', 'utf8')) as AiInput
const cases = JSON.parse(readFileSync('tests/fixtures/ai-evaluation.json', 'utf8')) as EvaluationCase[]
if (cases.length !== 8 || cases[0]?.id !== 'en-hardware' || cases.some((item) => !['en', 'ar', 'ru', 'fr'].includes(item.locale) ||
  !['hardware', 'software', 'network', null].includes(item.expectedCategory) ||
  !['low', 'medium', 'high', null].includes(item.expectedPriority))) throw new Error('fictional_fixture_changed')
const categories = [{ id: 'hardware' }, { id: 'software' }, { id: 'network' }, { id: 'other' }]
const categoryIds = new Set(categories.map((item) => item.id))
const report: Record<string, unknown> = {
  kind: 'helpdesk-cloud-integration-summary', schemaVersion: 1, configuredProvider: 'ollama', requestedModel: model,
  fictionalDataOnly: true, status: 'running', stages: [] as string[],
}
const stages = report.stages as string[]
const samples: Array<{ availableMiB: number; diskAvailableMiB: number }> = []
const sample = () => {
  const value = measureResources(process.env.RUNNER_TEMP!)
  samples.push(value)
  if (value.availableMiB < 1536) throw new Error('memory_safety_stop')
  if (value.diskAvailableMiB < 1024) throw new Error('disk_safety_stop')
  return value
}
const post = async (path: string, value: unknown) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value),
    signal: AbortSignal.timeout(105000),
  })
  return { status: response.status, body: await response.json() as unknown }
}
const get = async (path: string) => {
  const response = await fetch(`${baseUrl}${path}`, { signal: AbortSignal.timeout(10000) })
  return { status: response.status, body: await response.json() as unknown }
}
const inputFor = (item: EvaluationCase, index: number, dataset: 'live' | 'demo' = 'live'): AiInput => ({
  ...base, dataset, preferredOutputLanguage: item.locale, categories,
  tickets: [{ ...base.tickets[0]!, id: `60000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    reference: `CLOUD-${index + 1}`, origin: dataset === 'demo' ? 'demo' : 'user',
    title: item.title, description: item.description, category: 'other', priority: 'medium' }],
})
function assert(condition: unknown, code: string): asserts condition { if (!condition) throw new Error(code) }
const pollJob = async (id: string) => {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    sample()
    const response = await get(`/api/automation/tickets/${id}`)
    assert(response.status === 200 && isAutomationJobResponse(response.body, categoryIds), 'workflow_poll_failed')
    if (response.body.status !== 'processing') return response.body
    await new Promise((resolve) => setTimeout(resolve, 3000))
  }
  throw new Error('workflow_timeout')
}
const monitoring = async () => {
  const response = await get('/api/monitoring')
  assert(response.status === 200 && isMonitoringSnapshot(response.body), 'monitoring_unavailable')
  return response.body
}
const run = async () => {
  assert(sample().availableMiB >= 3072, 'memory_preflight_below_3gib')
  const ollamaPidPath = `${process.env.RUNNER_TEMP}/helpdesk-ollama.pid`
  await verifyOllamaService(ollamaPidPath)
  const tags = await fetch('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(10000) })
  const models = await tags.json() as { models?: Array<{ name?: string }> }
  assert(tags.ok && models.models?.some((item) => item.name === model), 'model_not_installed')
  report.runtime = { controlledOllamaProcess: true, modelAvailable: true }
  const article = await post('/api/knowledge', {
    title: 'Projector lamp diagnostic guide', language: 'en', templateId: 'it-services', format: 'text', privacyApproved: true,
    content: 'If a projector powers on but its lamp stays dark and the lamp warning LED is lit, inspect the lamp status and follow the device service procedure. Do not claim a repair is complete without inspection.',
  })
  assert(article.status === 201 && article.body && typeof article.body === 'object' && 'id' in article.body && typeof article.body.id === 'string', 'knowledge_create_failed')
  const documentId = article.body.id as string
  const listed = await get('/api/knowledge?template=it-services')
  assert(listed.status === 200 && isKnowledgeListResponse(listed.body) && listed.body.documents.some((item) => item.id === documentId), 'knowledge_list_failed')
  const search = await get('/api/knowledge/search?template=it-services&q=projector%20lamp%20warning')
  assert(search.status === 200 && search.body && typeof search.body === 'object' && 'sources' in search.body && Array.isArray(search.body.sources) &&
    search.body.sources.some((source: { documentId?: string }) => source.documentId === documentId), 'knowledge_retrieval_failed')
  stages.push('knowledge_ingestion_and_retrieval')

  const predictions: EvaluationPrediction[] = []
  const casesReport: Array<{ caseNumber: number; caseId: string; locale: string; status: string; durationMs: number;
    expectedCategory: string | null; category: string | null; expectedPriority: string | null; priority: string | null;
    priorityMatched: boolean; citedDocument: boolean; sourceEvidencePresent: boolean;
    evidenceQuoteMatched: boolean; unsupportedProcedureWithheld: boolean | null }> = []
  let citations: Array<{ documentId: string; chunkId: string }> = []
  let evidenceQuoteMatched = false
  for (const [index, item] of cases.entries()) {
    sample()
    const started = performance.now()
    let status = 'valid'
    let category: string | null = null
    let priority: string | null = null
    let citedDocument = false
    let sourceEvidencePresent = false
    let caseEvidenceMatched = false
    let unsupportedProcedureWithheld: boolean | null = null
    try {
      const response = await post('/api/ai/analyze', inputFor(item, index))
      assert(response.status === 200 && isAiAnalysisResponse(response.body, categoryIds), 'invalid_analysis_response')
      assert(response.body.mode === 'ollama' && response.body.model === model && response.body.analysis.humanReviewRequired, 'not_real_reviewed_inference')
      report.observedProvider = response.body.mode
      report.observedModel = response.body.model
      category = response.body.analysis.suggestedCategory ?? null
      priority = response.body.analysis.suggestedPriority ?? null
      citedDocument = response.body.sources?.some((source) => source.documentId === documentId) ?? false
      const evidence = response.body.analysis.sourceEvidence
      sourceEvidencePresent = Boolean(evidence)
      caseEvidenceMatched = Boolean(evidence && response.body.sources?.some((source) =>
        source.documentId === evidence.documentId && source.chunkId === evidence.chunkId && source.excerpt.includes(evidence.quote)))
      if (response.body.sources?.length && !evidence) {
        unsupportedProcedureWithheld = response.body.analysis.suggestedSolution === ungroundedSolution[item.locale]
        assert(unsupportedProcedureWithheld, 'ungrounded_procedure_exposed')
      }
      if (index === 0) {
        citations = (response.body.sources ?? []).map(({ documentId, chunkId }) => ({ documentId, chunkId }))
        evidenceQuoteMatched = caseEvidenceMatched
        assert(citedDocument, 'rag_citation_missing')
      }
    } catch (error) {
      status = error instanceof Error && /^[a-z_]+$/.test(error.message) ? error.message : 'analysis_failed'
      if (status === 'memory_safety_stop') throw error
    }
    const durationMs = Math.round(performance.now() - started)
    casesReport.push({ caseNumber: index + 1, caseId: item.id, locale: item.locale, status, durationMs,
      expectedCategory: item.expectedCategory, category, expectedPriority: item.expectedPriority, priority,
      priorityMatched: status === 'valid' && priority === item.expectedPriority, citedDocument,
      sourceEvidencePresent, evidenceQuoteMatched: caseEvidenceMatched, unsupportedProcedureWithheld })
    predictions.push({ id: item.id, category: status === 'valid' ? category : 'invalid',
      priority: status === 'valid' ? priority : 'invalid' })
    sample()
  }
  const score = scoreEvaluation(cases, predictions)
  report.evaluation = { ...score, validResponses: casesReport.filter((item) => item.status === 'valid').length,
    meanDurationMs: Math.round(casesReport.reduce((sum, item) => sum + item.durationMs, 0) / casesReport.length), cases: casesReport }
  report.rag = { retrieved: true, sourceAvailable: true, expectedDocumentId: documentId, citations,
    citationMatchesRetrievedDocument: casesReport[0]?.citedDocument === true,
    sourceEvidencePresent: casesReport[0]?.sourceEvidencePresent === true, evidenceQuoteMatched,
    unsupportedProcedureWithheld: casesReport[0]?.unsupportedProcedureWithheld,
    rawModelOutputAvailable: false, answerGroundingVerified: false }
  stages.push('sequential_real_ollama_evaluation')
  assert(casesReport[0]?.citedDocument, 'rag_citation_missing')

  const workflowInput = inputFor(cases[0]!, 90)
  const originalInput = JSON.stringify(workflowInput)
  const started = performance.now()
  const submitted = await post('/api/automation/tickets', workflowInput)
  assert([200, 202].includes(submitted.status) && isAutomationJobResponse(submitted.body, categoryIds), 'workflow_submit_failed')
  const ticketId = workflowInput.tickets[0]!.id
  const finalJob = await pollJob(ticketId)
  const workflowDurationMs = Math.round(performance.now() - started)
  assert(finalJob.status === 'completed' && finalJob.result?.mode === 'ollama' && finalJob.result.analysis.humanReviewRequired, 'workflow_not_completed')
  assert(JSON.stringify(workflowInput) === originalInput, 'input_changed_without_approval')
  const duplicate = await post('/api/automation/tickets', workflowInput)
  assert(duplicate.status === 200 && isAutomationJobResponse(duplicate.body, categoryIds) && duplicate.body.attempts === 1, 'deduplication_failed')
  const rejectedDemo = await post('/api/automation/tickets', inputFor(cases[0]!, 91, 'demo'))
  assert(rejectedDemo.status === 400, 'demo_isolation_failed')
  const demoJob = await get('/api/automation/tickets/60000000-0000-4000-8000-000000000092')
  assert(demoJob.status === 404, 'demo_job_was_created')

  const retryInput = inputFor(cases[0]!, 92)
  const originalRetryInput = JSON.stringify(retryInput)
  const retryId = retryInput.tickets[0]!.id
  const beforeFailure = await monitoring()
  await stopOllamaService(ollamaPidPath)
  let failedJob: AutomationJobResponse | null = null
  const retryStarted = performance.now()
  try {
    const n8nHealth = await fetch('http://127.0.0.1:5678/healthz', { signal: AbortSignal.timeout(10000) })
    assert(n8nHealth.ok, 'n8n_unavailable_during_failure_test')
    const failing = await post('/api/automation/tickets', retryInput)
    assert(failing.status === 202 && isAutomationJobResponse(failing.body, categoryIds), 'workflow_failure_submit_failed')
    failedJob = await pollJob(retryId)
    assert(failedJob.status === 'failed' && ['workflow_failed', 'workflow_unavailable'].includes(failedJob.error ?? '') &&
      failedJob.attempts === 1, 'expected_n8n_failure_missing')
    const afterFailure = await monitoring()
    assert(afterFailure.live.providerStats.ollama.failures === beforeFailure.live.providerStats.ollama.failures + 1,
      'n8n_failure_did_not_reach_backend')
  } finally {
    sample()
    await startOllamaService(ollamaPidPath)
    await verifyOllamaService(ollamaPidPath)
  }
  assert(failedJob?.status === 'failed', 'expected_n8n_failure_missing')
  const retried = await post(`/api/automation/tickets/${retryId}/retry`, retryInput)
  assert(retried.status === 202 && isAutomationJobResponse(retried.body, categoryIds) && retried.body.attempts === 2, 'workflow_retry_submit_failed')
  const retriedJob = await pollJob(retryId)
  assert(retriedJob.status === 'completed' && retriedJob.attempts === 2 && retriedJob.result?.mode === 'ollama' &&
    retriedJob.result.analysis.humanReviewRequired, 'workflow_retry_not_completed')
  const afterRetry = await monitoring()
  assert(afterRetry.live.providerStats.ollama.successes === beforeFailure.live.providerStats.ollama.successes + 1,
    'n8n_retry_did_not_reach_backend')
  assert(JSON.stringify(retryInput) === originalRetryInput, 'retry_input_changed_without_approval')
  const retryDurationMs = Math.round(performance.now() - retryStarted)

  const log = readFileSync(process.env.AUTOMATION_LOG_PATH!, 'utf8')
  const entries = log.trim().split('\n').map((line) => JSON.parse(line) as { ticketId?: string; status?: string; attempts?: number })
  const firstEntries = entries.filter((entry) => entry.ticketId === ticketId)
  const retryEntries = entries.filter((entry) => entry.ticketId === retryId)
  assert(entries.length === 6 && firstEntries.length === 2 && firstEntries[0]?.status === 'processing' && firstEntries[1]?.status === 'completed' &&
    firstEntries.every((entry) => entry.attempts === 1) && retryEntries.length === 4 &&
    retryEntries.map((entry) => `${entry.status}:${entry.attempts}`).join(',') === 'processing:1,failed:1,processing:2,completed:2' &&
    !log.includes(workflowInput.tickets[0]!.title) && !log.includes(workflowInput.tickets[0]!.description) &&
    !log.includes(retryInput.tickets[0]!.title) && !log.includes(retryInput.tickets[0]!.description), 'execution_log_invalid')
  report.workflow = { status: finalJob.status, attempts: finalJob.attempts, durationMs: workflowDurationMs,
    deduplicated: duplicate.body.attempts === finalJob.attempts, demoRejected: rejectedDemo.status === 400 && demoJob.status === 404,
    humanReviewRequired: finalJob.result.analysis.humanReviewRequired, inputUnchanged: JSON.stringify(workflowInput) === originalInput,
    retry: { firstStatus: failedJob.status, firstError: failedJob.error, finalStatus: retriedJob.status,
      attempts: retriedJob.attempts, durationMs: retryDurationMs,
      backendFailureObserved: afterRetry.live.providerStats.ollama.failures === beforeFailure.live.providerStats.ollama.failures + 1,
      backendSuccessObserved: afterRetry.live.providerStats.ollama.successes === beforeFailure.live.providerStats.ollama.successes + 1 },
    logEntries: entries.length }
  stages.push('n8n_webhook_deduplication_demo_isolation_failure_retry')
  report.status = casesReport.every((item) => item.status === 'valid') ? 'passed' : 'failed'
  if (report.status !== 'passed') throw new Error('evaluation_responses_failed')
}

run().catch((error: unknown) => {
  report.status = 'failed'
  report.failure = error instanceof Error && /^[a-z_]+$/.test(error.message) ? error.message : 'verification_failed'
  process.exitCode = 1
}).finally(() => {
  report.memory = { minAvailableMiB: samples.length ? Math.min(...samples.map((item) => item.availableMiB)) : null,
    minDiskAvailableMiB: samples.length ? Math.min(...samples.map((item) => item.diskAvailableMiB)) : null,
    samples: samples.length }
  try { report.memoryPeakMiB = Math.round(Number(readFileSync('/sys/fs/cgroup/memory.peak', 'utf8').trim()) / 1024 ** 2) }
  catch { report.memoryPeakMiB = null }
  writeFileSync(output, JSON.stringify(report, null, 2))
})
