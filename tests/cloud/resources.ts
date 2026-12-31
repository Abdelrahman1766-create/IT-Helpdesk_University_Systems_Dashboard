import { readFileSync, statfsSync } from 'node:fs'

const mib = 1024 ** 2
const readNumber = (path: string) => {
  try { return Number(readFileSync(path, 'utf8').trim()) } catch { return null }
}

export const effectiveAvailableMiB = (meminfo: string, cgroupLimit: string | null, cgroupUsed: string | null) => {
  const hostKiB = Number(/^MemAvailable:\s+(\d+) kB/m.exec(meminfo)?.[1])
  if (!Number.isFinite(hostKiB)) throw new Error('memory_unavailable')
  const hostMiB = Math.floor(hostKiB / 1024)
  const limit = cgroupLimit === null || cgroupLimit.trim() === 'max' ? null : Number(cgroupLimit.trim())
  const used = cgroupUsed === null ? null : Number(cgroupUsed.trim())
  const cgroupMiB = limit !== null && used !== null && Number.isSafeInteger(limit) && Number.isSafeInteger(used) ?
    Math.floor(Math.max(0, limit - used) / mib) : null
  return { hostMiB, cgroupMiB, availableMiB: Math.min(hostMiB, cgroupMiB ?? hostMiB) }
}

export const measureResources = (path: string) => {
  const meminfo = readFileSync('/proc/meminfo', 'utf8')
  let cgroupLimit: string | null = null
  let cgroupUsed: string | null = null
  try {
    cgroupLimit = readFileSync('/sys/fs/cgroup/memory.max', 'utf8')
    cgroupUsed = readFileSync('/sys/fs/cgroup/memory.current', 'utf8')
  } catch {
    const limit = readNumber('/sys/fs/cgroup/memory/memory.limit_in_bytes')
    const used = readNumber('/sys/fs/cgroup/memory/memory.usage_in_bytes')
    if (limit !== null && used !== null) { cgroupLimit = String(limit); cgroupUsed = String(used) }
  }
  const stats = [statfsSync(path), statfsSync('/')]
  return { ...effectiveAvailableMiB(meminfo, cgroupLimit, cgroupUsed),
    diskAvailableMiB: Math.min(...stats.map((item) => Math.floor(item.bavail * item.bsize / mib))) }
}

export const requireResources = (path: string, minimumMemoryMiB: number, minimumDiskMiB: number) => {
  const measured = measureResources(path)
  if (measured.availableMiB < minimumMemoryMiB) throw new Error('memory_safety_stop')
  if (measured.diskAvailableMiB < minimumDiskMiB) throw new Error('disk_safety_stop')
  return measured
}
