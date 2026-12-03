import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCircleX,
  IconGauge,
  IconShieldCheck,
  IconSparkles,
} from '@tabler/icons-react'
import type { ReactNode } from 'react'

export const DRAFT_CATEGORY_META: Record<
  string,
  { label: string; colors: 'primary' | 'danger' | 'warning' | 'secondary' | 'neutral'; icon: ReactNode }
> = {
  positive: { label: '正向', colors: 'primary', icon: <IconCircleCheck size={14} /> },
  negative: { label: '负向', colors: 'danger', icon: <IconCircleX size={14} /> },
  boundary: { label: '边界', colors: 'warning', icon: <IconAlertTriangle size={14} /> },
  security: { label: '安全', colors: 'danger', icon: <IconShieldCheck size={14} /> },
  performance: { label: '性能', colors: 'secondary', icon: <IconGauge size={14} /> },
  usability: { label: '易用性', colors: 'neutral', icon: <IconSparkles size={14} /> },
}

export const DRAFT_STATUS_META: Record<string, { label: string; colors: 'primary' | 'danger' | 'neutral' | 'warning' }> = {
  pending: { label: '待审核', colors: 'neutral' },
  adopted: { label: '已采纳', colors: 'primary' },
  rejected: { label: '不采纳', colors: 'danger' },
}

export const DRAFT_STATUS_FILTER_OPTIONS = [
  { id: 'all', label: '全部状态', value: 'all' },
  { id: 'pending', label: '待审核', value: 'pending' },
  { id: 'adopted', label: '已采纳', value: 'adopted' },
  { id: 'rejected', label: '不采纳', value: 'rejected' },
]

export const TASK_STATUS_META: Record<
  string,
  { label: string; colors: 'primary' | 'danger' | 'neutral' | 'warning' | 'secondary' }
> = {
  pending: { label: '待生成', colors: 'neutral' },
  running: { label: '生成中', colors: 'warning' },
  succeeded: { label: '生成成功', colors: 'primary' },
  failed: { label: '生成失败', colors: 'danger' },
}

export const TEST_TYPE_LABELS: Record<string, string> = {
  web: 'Web UI',
  api: 'API',
  mobile: '移动端',
  harmonyos: '鸿蒙',
  performance: '性能',
  security: '安全',
}


export const TAG_LABEL_META: Record<string, string> = {
  usability: '易用性',
  suggestion: '建议',
  dropdown: '下拉框',
  positive: '正向',
  negative: '负向',
  boundary: '边界',
  security: '安全',
  performance: '性能',
  functional: '功能',
  regression: '回归',
  smoke: '冒烟',
  integration: '集成',
  e2e: '端到端',
  ui: '界面',
  api: '接口',
  mobile: '移动端',
  web: 'Web',
  accessibility: '无障碍',
  compatibility: '兼容性',
  login: '登录',
  search: '搜索',
  navigation: '导航',
  form: '表单',
  validation: '校验',
  error: '异常',
  empty: '空状态',
}

export function formatTaskStatusLabel(status?: string | null): string {
  if (!status) return '-'
  return TASK_STATUS_META[status]?.label ?? status
}

export function formatTagLabel(tag: string): string {
  const raw = tag.trim()
  if (!raw) return raw
  const key = raw.toLowerCase()
  return TAG_LABEL_META[key] ?? raw
}
