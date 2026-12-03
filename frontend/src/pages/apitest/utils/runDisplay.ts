import dayjs from 'dayjs'

import type { StatusTagColor } from '../constants'

export function formatIsoDateTime(iso: string | null | undefined): string {
  if (iso == null || iso === '') return '—'
  const d = dayjs(iso)
  return d.isValid() ? d.format('YYYY-MM-DD HH:mm:ss') : String(iso)
}

export function formatDurationMs(ms: number | null | undefined): string {
  if (ms == null || Number.isNaN(ms)) return '—'
  const n = Math.max(0, Math.round(ms))
  if (n < 1000) return `${n} ms`
  const sec = Math.floor(n / 1000)
  if (sec < 60) return `${sec} 秒`
  const min = Math.floor(sec / 60)
  const rem = sec % 60
  return rem ? `${min} 分 ${rem} 秒` : `${min} 分`
}

export function runStatusLabel(status: string | undefined): string {
  const s = (status || '').toLowerCase()
  const map: Record<string, string> = {
    success: '成功',
    passed: '通过',
    partial: '部分失败',
    failed: '失败',
    error: '异常',
    running: '运行中',
    pending: '待执行',
    cancelled: '已取消',
  }
  return map[s] || (status || '—')
}

export function runTypeLabel(runType?: string | null): string {
  const key = String(runType || '').toLowerCase()
  const map: Record<string, string> = {
    request: '接口用例',
    test_case: '接口用例',
    collection: '场景用例',
    preview: '预览执行',
  }
  return map[key] || runType || '—'
}

export function executorLabel(row: {
  executor?: string
  executor_name?: string
  created_by?: { name?: string; username?: string; nick_name?: string } | string | null
}): string {
  if (row.executor_name) return row.executor_name
  if (row.executor) return row.executor
  const by = row.created_by
  if (by && typeof by === 'object') {
    return by.name || by.nick_name || by.username || '系统'
  }
  if (typeof by === 'string' && by.trim()) return by
  return '系统'
}

export function runStatusTone(status?: string | null): StatusTagColor {
  const s = (status || '').toLowerCase()
  if (s === 'success' || s === 'passed') return 'secondary'
  if (s === 'partial' || s === 'running' || s === 'pending') return 'warning'
  if (s === 'failed' || s === 'error' || s === 'cancelled') return 'danger'
  return 'primary'
}

export function runStatusToneForReport(status?: string): StatusTagColor {
  const s = (status || '').toLowerCase()
  if (s === 'success' || s === 'passed') return 'secondary'
  if (s === 'partial') return 'warning'
  if (s === 'failed' || s === 'error') return 'danger'
  if (s === 'running' || s === 'pending') return 'warning'
  return 'primary'
}
