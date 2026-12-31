import { describe, expect, it } from 'vitest'
import { hasRequiredOllamaEnvironment } from '../cloud/ollama-runtime'

describe('controlled Ollama process configuration', () => {
  it('accepts only the constrained loopback service environment', () => {
    const raw = 'OLLAMA_HOST=127.0.0.1:11434\0OLLAMA_MAX_LOADED_MODELS=1\0OLLAMA_NUM_PARALLEL=1\0OLLAMA_CONTEXT_LENGTH=2048\0'
    expect(hasRequiredOllamaEnvironment(raw)).toBe(true)
    expect(hasRequiredOllamaEnvironment(raw.replace('OLLAMA_NUM_PARALLEL=1', 'OLLAMA_NUM_PARALLEL=4'))).toBe(false)
    expect(hasRequiredOllamaEnvironment(raw.replace('127.0.0.1', '0.0.0.0'))).toBe(false)
  })
})
