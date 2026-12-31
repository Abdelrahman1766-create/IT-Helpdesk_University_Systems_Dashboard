import { describe, expect, it } from 'vitest'
import { effectiveAvailableMiB } from '../cloud/resources'

describe('cloud resource guard', () => {
  const meminfo = 'MemTotal: 16384000 kB\nMemAvailable: 8192000 kB\n'

  it('uses the lower cgroup headroom instead of host RAM', () => {
    expect(effectiveAvailableMiB(meminfo, String(4 * 1024 ** 3), String(3 * 1024 ** 3)))
      .toEqual({ hostMiB: 8000, cgroupMiB: 1024, availableMiB: 1024 })
  })

  it('uses host RAM when the cgroup has no limit', () => {
    expect(effectiveAvailableMiB(meminfo, 'max', '1000').availableMiB).toBe(8000)
  })

  it('stops when cgroup usage reaches its limit', () => {
    expect(effectiveAvailableMiB(meminfo, '1000', '1200').availableMiB).toBe(0)
  })

  it('rejects missing host measurements', () => {
    expect(() => effectiveAvailableMiB('MemTotal: 1000 kB', null, null)).toThrow('memory_unavailable')
  })
})
