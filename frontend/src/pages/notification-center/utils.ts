export function unwrapData<T>(res: unknown): T {
  if (res != null && typeof res === 'object' && 'data' in res) {
    return (res as { data: T }).data
  }
  return res as T
}

export function unwrapList<T>(res: unknown): T[] {
  const data = unwrapData<T[] | unknown>(res)
  return Array.isArray(data) ? data : []
}

export function statusTone(status?: string) {
  if (status === 'active' || status === 'sent' || status === 'success') return 'secondary' as const
  if (status === 'failed' || status === 'error') return 'danger' as const
  if (status === 'pending' || status === 'running') return 'warning' as const
  if (status === 'cancelled') return 'primary' as const
  return 'primary' as const
}

const SEND_STATUS_LABELS: Record<string, string> = {
  sent: '发送成功',
  failed: '发送失败',
  pending: '待发送',
}

const CHANNEL_STATUS_LABELS: Record<string, string> = {
  active: '启用',
  disabled: '禁用',
}

const SCOPE_TYPE_LABELS: Record<string, string> = {
  platform: '平台',
  project: '项目',
}

export function sendStatusLabel(status?: string | null) {
  if (!status) return '—'
  return SEND_STATUS_LABELS[status] ?? status
}

export function channelStatusLabel(status?: string | null) {
  if (!status) return '—'
  return CHANNEL_STATUS_LABELS[status] ?? status
}

export function scopeTypeLabel(scope?: string | null) {
  if (!scope) return '—'
  return SCOPE_TYPE_LABELS[scope] ?? scope
}

export const SEND_STATUS_OPTIONS = [
  { id: 'sent', label: '发送成功', value: 'sent' },
  { id: 'failed', label: '发送失败', value: 'failed' },
  { id: 'pending', label: '待发送', value: 'pending' },
] as const

export const FILTER_ALL = '__all__'
