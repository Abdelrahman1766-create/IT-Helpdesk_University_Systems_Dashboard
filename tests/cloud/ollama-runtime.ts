import { spawn } from 'node:child_process'
import { readFileSync, readlinkSync, writeFileSync } from 'node:fs'

const endpoint = 'http://127.0.0.1:11434/api/version'
const required = {
  OLLAMA_HOST: '127.0.0.1:11434',
  OLLAMA_MAX_LOADED_MODELS: '1',
  OLLAMA_NUM_PARALLEL: '1',
  OLLAMA_CONTEXT_LENGTH: '2048',
} as const

export const hasRequiredOllamaEnvironment = (raw: string) => {
  const entries = new Set(raw.split('\0'))
  return Object.entries(required).every(([key, value]) => entries.has(`${key}=${value}`))
}

const pidFrom = (path: string) => {
  const pid = Number(readFileSync(path, 'utf8').trim())
  if (!Number.isSafeInteger(pid) || pid <= 1) throw new Error('invalid_ollama_pid')
  return pid
}

export const verifyOllamaProcess = (path: string) => {
  const pid = pidFrom(path)
  process.kill(pid, 0)
  if (!readlinkSync(`/proc/${pid}/exe`).endsWith('/ollama') ||
    !readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('serve') ||
    !hasRequiredOllamaEnvironment(readFileSync(`/proc/${pid}/environ`, 'utf8'))) {
    throw new Error('ollama_configuration_mismatch')
  }
  return pid
}

const responding = async () => {
  try { return (await fetch(endpoint, { signal: AbortSignal.timeout(1000) })).ok } catch { return false }
}

export const verifyOllamaService = async (path: string) => {
  verifyOllamaProcess(path)
  if (!await responding()) throw new Error('ollama_service_unavailable')
}

export const stopOllamaService = async (path: string) => {
  process.kill(verifyOllamaProcess(path), 'SIGTERM')
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (!await responding()) return
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error('ollama_stop_failed')
}

export const startOllamaService = async (path: string) => {
  if (await responding()) throw new Error('ollama_port_already_in_use')
  const child = spawn('ollama', ['serve'], {
    env: { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR, ...required },
    detached: true, stdio: 'ignore',
  })
  await new Promise<void>((resolve, reject) => {
    child.once('spawn', resolve)
    child.once('error', reject)
  })
  if (!child.pid) throw new Error('ollama_start_failed')
  child.unref()
  writeFileSync(path, String(child.pid), { mode: 0o600 })
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try { await verifyOllamaService(path); return } catch { /* Wait for the process to bind. */ }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error('ollama_start_failed')
}
