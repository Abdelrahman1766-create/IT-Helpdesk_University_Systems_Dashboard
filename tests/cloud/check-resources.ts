import { requireResources } from './resources'

if (process.env.GITHUB_ACTIONS !== 'true' || process.env.RUNNER_OS !== 'Linux' || !process.env.RUNNER_TEMP) {
  throw new Error('cloud_runner_required')
}
const [memory, disk] = process.argv.slice(2).map(Number)
if (memory === undefined || disk === undefined || !Number.isSafeInteger(memory) || !Number.isSafeInteger(disk) || memory < 0 || disk < 0) {
  throw new Error('invalid_resource_threshold')
}
const result = requireResources(process.env.RUNNER_TEMP, memory, disk)
process.stdout.write(`Available: ${result.availableMiB} MiB memory, ${result.diskAvailableMiB} MiB disk\n`)
