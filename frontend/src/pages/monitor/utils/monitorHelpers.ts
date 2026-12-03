import type { ButtonVariants } from '@ntestercui/Button'

type ProgressColor = NonNullable<ButtonVariants['colors']>

export function getUsageProgressColor(usage?: number): ProgressColor {
  const value = Number(usage) || 0
  if (value >= 90) return 'danger'
  if (value >= 70) return 'warning'
  return 'secondary'
}

export function getUsageValueClass(usage?: number) {
  const value = Number(usage) || 0
  if (value >= 90) return 'monitor-usage-item__value--danger'
  if (value >= 70) return 'monitor-usage-item__value--warning'
  return 'monitor-usage-item__value--secondary'
}

export function formatPercent(value?: number, digits = 1) {
  return `${(Number(value) || 0).toFixed(digits)}%`
}

export function averageDiskUsage(disks: Array<{ usage?: number }> = []) {
  if (!disks.length) return 0
  const total = disks.reduce((sum, disk) => sum + (Number(disk.usage) || 0), 0)
  return Number((total / disks.length).toFixed(1))
}

export function parseCacheMonitorStats(info: Record<string, unknown> = {}) {
  const hits = Number(info.keyspace_hits) || 0
  const misses = Number(info.keyspace_misses) || 0
  const total = hits + misses

  return {
    memoryDisplay: String(info.used_memory_human || '—'),
    redisVersion: String(info.redis_version || '—'),
    connectedClients: Number(info.connected_clients) || 0,
    hitRate: total > 0 ? Number(((hits / total) * 100).toFixed(1)) : 0,
    memoryStats: {
      used_memory: Number(info.used_memory) || 0,
      used_memory_human: String(info.used_memory_human || '0B'),
      used_memory_rss: Number(info.used_memory_rss) || 0,
      maxmemory: Number(info.maxmemory) || 0,
    },
    performanceStats: {
      instantaneous_ops_per_sec: Number(info.instantaneous_ops_per_sec) || 0,
      hit_rate: total > 0 ? Number(((hits / total) * 100).toFixed(1)) : 0,
    },
  }
}
