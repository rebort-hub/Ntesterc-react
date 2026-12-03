import type { StatusTagColor } from '../constants'

/** 解析列表响应为数组（支持 items / list / records / data） */
export function unwrapArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[]
  const root = res as { data?: unknown; items?: unknown; list?: unknown; records?: unknown } | null
  if (!root || typeof root !== 'object') return []
  if (Array.isArray(root.items)) return root.items as T[]
  if (Array.isArray(root.list)) return root.list as T[]
  if (Array.isArray(root.records)) return root.records as T[]
  if (Array.isArray(root.data)) return root.data as T[]
  const nested = root.data as { data?: unknown; items?: unknown } | undefined
  if (nested && typeof nested === 'object') {
    if (Array.isArray(nested.items)) return nested.items as T[]
    if (Array.isArray(nested.data)) return nested.data as T[]
  }
  return []
}

export function runStatusTone(status?: string): StatusTagColor {
  if (status === 'passed' || status === 'success') return 'secondary'
  if (status === 'failed' || status === 'error') return 'danger'
  if (status === 'running' || status === 'pending') return 'warning'
  return 'primary'
}
