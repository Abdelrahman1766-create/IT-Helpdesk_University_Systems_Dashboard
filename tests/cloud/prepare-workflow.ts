import { readFileSync, writeFileSync } from 'node:fs'

const workflowId = 'helpdeskcloudverify001'
const output = process.argv[2]
if (!output) throw new Error('Temporary output path required')

const source = JSON.parse(readFileSync('automation/n8n/helpdesk-ticket-created.json', 'utf8')) as Record<string, unknown>
const nodes = source.nodes
if (!Array.isArray(nodes) || nodes.length !== 3 || source.active !== false ||
  !nodes.every((node) => node && typeof node === 'object' && typeof (node as { type?: unknown }).type === 'string') ||
  !nodes.some((node) => (node as { type: string }).type === 'n8n-nodes-base.webhook') ||
  !nodes.some((node) => (node as { type: string }).type === 'n8n-nodes-base.httpRequest') ||
  !nodes.some((node) => (node as { type: string }).type === 'n8n-nodes-base.respondToWebhook')) {
  throw new Error('Unexpected n8n workflow shape')
}
writeFileSync(output, JSON.stringify({ ...source, id: workflowId }))
process.stdout.write(`${workflowId}\n`)
