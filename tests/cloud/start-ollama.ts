import { startOllamaService, verifyOllamaService } from './ollama-runtime'

if (process.env.GITHUB_ACTIONS !== 'true' || process.env.RUNNER_OS !== 'Linux') throw new Error('cloud_runner_required')
const path = process.argv[2]
if (!path) throw new Error('ollama_pid_path_required')
await startOllamaService(path)
await verifyOllamaService(path)
process.stdout.write('Controlled Ollama service ready\n')
