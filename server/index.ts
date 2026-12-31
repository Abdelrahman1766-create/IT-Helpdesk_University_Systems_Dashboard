import { createServer } from 'node:http'
import { analyzeTicket, AiServiceError, isValidAnalysisInput } from './aiService'
import { AutomationError, AutomationService } from './automationService'
import { KnowledgeError, KnowledgeService } from './knowledgeService'
import { MonitoringError, MonitoringService } from './monitoringService'
import type { AiProvider, MonitoringDataset, RetrievalOutcome } from '../src/domain/monitoring'
import { uuidPattern } from '../src/domain/tickets'
import { isTemplateId } from '../src/domain/workspace'

const port = Number(process.env.AI_PORT ?? 8787)
const host = '127.0.0.1'
const allowedOrigin = process.env.AI_ALLOWED_ORIGIN ?? 'http://127.0.0.1:5186'
const maxBytes = 65536

export const createAiServer = (automation = new AutomationService(), knowledge = new KnowledgeService(), monitoring = new MonitoringService()) => createServer(async (request, response) => {
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  if (request.headers.origin && request.headers.origin !== allowedOrigin) {
    response.writeHead(403).end(JSON.stringify({ error: 'forbidden' }))
    return
  }
  if (request.url === '/api/ai/health' && request.method === 'GET') {
    response.writeHead(200).end(JSON.stringify({ status: 'ok', mode: process.env.AI_PROVIDER ?? 'demo' }))
    return
  }
  if (request.url === '/api/monitoring' && request.method === 'GET') {
    try { const snapshot = monitoring.snapshot(); response.writeHead(200).end(JSON.stringify(snapshot)) }
    catch { response.writeHead(503).end(JSON.stringify({ error: 'storage_unavailable' })) }
    return
  }
  const url = new URL(request.url ?? '/', `http://${host}:${port}`)
  const knowledgeId = /^\/api\/knowledge\/([0-9a-fA-F-]{36})$/.exec(url.pathname)?.[1]
  const template = url.searchParams.get('template')
  if (url.pathname.startsWith('/api/knowledge') && request.method === 'GET') {
    if (!template || !isTemplateId(template)) { response.writeHead(400).end(JSON.stringify({ error: 'invalid_request' })); return }
    try {
      if (url.pathname === '/api/knowledge') {
        const documents = knowledge.list(template)
        response.writeHead(200).end(JSON.stringify({ kind: 'helpdesk-knowledge-list', schemaVersion: 1, documents }))
        return
      }
      if (url.pathname === '/api/knowledge/search') {
        const sources = knowledge.search(url.searchParams.get('q') ?? '', template)
        response.writeHead(200).end(JSON.stringify({ kind: 'helpdesk-knowledge-search', schemaVersion: 1, sources }))
        return
      }
      if (knowledgeId && uuidPattern.test(knowledgeId)) {
        const doc = knowledge.get(knowledgeId, template)
        response.writeHead(doc ? 200 : 404).end(JSON.stringify(doc ?? { error: 'not_found' }))
        return
      }
    } catch (error) {
      const code = error instanceof KnowledgeError ? error.code : 'storage_unavailable'
      response.writeHead(code === 'invalid_request' ? 400 : 503).end(JSON.stringify({ error: code }))
      return
    }
  }
  if (knowledgeId && request.method === 'DELETE') {
    if (!template || !isTemplateId(template) || !uuidPattern.test(knowledgeId)) { response.writeHead(400).end(JSON.stringify({ error: 'invalid_request' })); return }
    try { knowledge.remove(knowledgeId, template); response.writeHead(200).end(JSON.stringify({ status: 'deleted' })) }
    catch (error) {
      const code = error instanceof KnowledgeError ? error.code : 'storage_unavailable'
      response.writeHead(code === 'not_found' ? 404 : 503).end(JSON.stringify({ error: code }))
    }
    return
  }
  const statusPath = /^\/api\/automation\/tickets\/([0-9a-fA-F-]{36})$/.exec(request.url ?? '')
  if (statusPath && request.method === 'GET' && uuidPattern.test(statusPath[1]!)) {
    const job = automation.get(statusPath[1]!)
    response.writeHead(job ? 200 : 404).end(JSON.stringify(job ?? { error: 'not_found' }))
    return
  }
  const retryPath = /^\/api\/automation\/tickets\/([0-9a-fA-F-]{36})\/retry$/.exec(request.url ?? '')
  const analyze = request.url === '/api/ai/analyze' && request.method === 'POST'
  const submit = request.url === '/api/automation/tickets' && request.method === 'POST'
  const retry = retryPath && request.method === 'POST' && uuidPattern.test(retryPath[1]!)
  const addKnowledge = request.url === '/api/knowledge' && request.method === 'POST'
  const feedback = request.url === '/api/monitoring/feedback' && request.method === 'POST'
  if (!analyze && !submit && !retry && !addKnowledge && !feedback) {
    response.writeHead(404).end(JSON.stringify({ error: 'not_found' }))
    return
  }
  if (request.headers['content-type']?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    response.writeHead(415).end(JSON.stringify({ error: 'unsupported_media_type' }))
    return
  }
  if (Number(request.headers['content-length'] ?? 0) > maxBytes) {
    response.writeHead(413).end(JSON.stringify({ error: 'request_too_large' }))
    return
  }
  let raw = ''
  let monitoredDataset: MonitoringDataset | null = null
  let monitoredProvider: AiProvider | null = null
  let started = 0
  try {
    for await (const chunk of request) {
      raw += chunk.toString()
      if (Buffer.byteLength(raw) > maxBytes) {
        response.writeHead(413).end(JSON.stringify({ error: 'request_too_large' }))
        return
      }
    }
    const input = JSON.parse(raw) as unknown
    if (feedback) {
      const result = monitoring.recordFeedback(input)
      response.writeHead(200).end(JSON.stringify({ status: 'recorded', duplicate: result.duplicate }))
    } else if (addKnowledge) {
      const doc = knowledge.add(input)
      response.writeHead(201).end(JSON.stringify(doc))
    } else if (analyze) {
      const provider = process.env.AI_PROVIDER ?? 'demo'
      if (isValidAnalysisInput(input) && ['demo', 'ollama', 'gemini'].includes(provider)) {
        monitoredDataset = input.dataset
        monitoredProvider = provider as AiProvider
        started = performance.now()
      }
      const result = await analyzeTicket(input, process.env, fetch, knowledge)
      if (monitoredDataset && monitoredProvider) {
        const retrieval: RetrievalOutcome = monitoredProvider !== 'ollama' || monitoredDataset !== 'live' ? 'not-applicable' :
          result.knowledgeUnavailable ? 'unavailable' : result.sources?.length ? 'retrieved' : 'no-match'
        monitoring.recordRequest({ dataset: monitoredDataset, provider: monitoredProvider, success: true,
          durationMs: performance.now() - started, retrieval, withheldCategory: !result.analysis.suggestedCategory })
      }
      response.writeHead(200).end(JSON.stringify(result))
    } else {
      const result = automation.submit(input, retry ? retryPath![1] : undefined)
      response.writeHead(result.status === 'processing' ? 202 : 200).end(JSON.stringify(result))
    }
  } catch (error) {
    if (monitoredDataset && monitoredProvider) monitoring.recordRequest({ dataset: monitoredDataset, provider: monitoredProvider,
      success: false, durationMs: performance.now() - started, retrieval: 'not-applicable', withheldCategory: false })
    const code = error instanceof AiServiceError || error instanceof AutomationError || error instanceof KnowledgeError || error instanceof MonitoringError ? error.code : 'invalid_request'
    const status = code === 'invalid_request' ? 400 : code === 'server_configuration' || code === 'not_configured' || code === 'log_unavailable' ? 503 :
      code === 'storage_unavailable' ? 503 : code === 'not_found' ? 404 : code === 'conflict' || code === 'not_retryable' || code === 'limit_reached' ? 409 : 502
    response.writeHead(status).end(JSON.stringify({ error: code }))
  }
})

if (process.env.NODE_ENV !== 'test') createAiServer().listen(port, host, () => { process.stdout.write(`AI API listening on http://${host}:${port}\n`) })
