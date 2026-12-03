import { UI_AUTOMATION_BASE } from '@/api/uitest/constants'
import {
  UI_AGENT_STATUS,
  UI_CASE_PUBLISH_STATUS,
  UI_ELEMENT_STATUS,
  UI_ELEMENT_TYPES,
  UI_JOB_STATUS,
  UI_REPORT_TYPE,
} from '@/api/uitest/constants'
import config from '@/config'
import { getToken } from '@/lib/auth'
import { unwrapArray } from '../apitest/utils'

export { unwrapArray, unwrapArray as unwrapPageItems }

function labelFromOptions(
  options: readonly { label: string; value: string }[],
  value?: string | null,
) {
  if (!value) return '—'
  return options.find((o) => o.value === value)?.label ?? value
}

export function uiCaseStatusLabel(value?: string | null) {
  return labelFromOptions(UI_CASE_PUBLISH_STATUS, value)
}

export function uiElementStatusLabel(value?: string | null) {
  return labelFromOptions(UI_ELEMENT_STATUS, value)
}

export function uiElementTypeLabel(value?: string | null) {
  return labelFromOptions(UI_ELEMENT_TYPES, value)
}

export function uiJobStatusLabel(value?: string | null) {
  return labelFromOptions(UI_JOB_STATUS, value)
}

export function uiAgentStatusLabel(value?: string | null) {
  return labelFromOptions(UI_AGENT_STATUS, value)
}

const UI_REPORT_STATUS: Record<string, string> = {
  draft: '草稿',
  passed: '通过',
  failed: '失败',
}

export function uiReportStatusLabel(value?: string | null) {
  if (!value) return '—'
  return UI_REPORT_STATUS[value] ?? value
}

export function uiReportTypeLabel(value?: string | null) {
  return labelFromOptions(UI_REPORT_TYPE, value)
}

const UI_RECORDER_SESSION_STATUS: Record<string, string> = {
  active: '进行中',
  closed: '已关闭',
  expired: '已过期',
}

export function uiRecorderSessionStatusLabel(value?: string | null) {
  if (!value) return '—'
  return UI_RECORDER_SESSION_STATUS[value] ?? value
}

export function unwrapData<T>(res: unknown): T | null {
  if (res == null) return null
  const root = res as { data?: T }
  if (root.data !== undefined) return root.data
  return res as T
}

export function runStatusTone(status?: string) {
  if (status === 'passed' || status === 'success' || status === 'online' || status === 'active') {
    return 'secondary' as const
  }
  if (status === 'failed' || status === 'error') {
    return 'danger' as const
  }
  if (status === 'running' || status === 'pending' || status === 'busy') {
    return 'warning' as const
  }
  return 'primary' as const
}

export function resolveUiAgentApiBase() {
  const raw = (config.apiBaseUrl || '/api/v1').trim()
  if (/^https?:\/\//i.test(raw)) return raw.replace(/\/$/, '')
  const prefix = raw.startsWith('/') ? raw : `/${raw}`
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${prefix}`.replace(/\/$/, '')
  }
  return prefix.replace(/\/$/, '')
}

/** 本地 Python Agent 应直连 FastAPI（开发环境用 VITE_PROXY_TARGET，避免误用 Vite 5173 仅 HTTP 代理） */
export function resolveAgentServerApiBase() {
  const apiPrefix = (config.apiBaseUrl || '/api/v1').trim().replace(/\/$/, '')
  const proxyTarget = (import.meta.env.VITE_PROXY_TARGET as string | undefined)?.trim().replace(/\/$/, '')
  if (proxyTarget) {
    const prefix = apiPrefix.startsWith('/') ? apiPrefix : `/${apiPrefix}`
    return `${proxyTarget}${prefix}`
  }
  return resolveUiAgentApiBase()
}

export function getPythonAgentPairCommand(apiBase: string, pairToken: string) {
  const server = apiBase || resolveAgentServerApiBase()
  const token = pairToken.replace(/"/g, '\\"')
  return `python run_agent.py --server "${server}" --pair-token="${token}" --launch-chrome`
}

export const PYTHON_AGENT_DIR = 'tools/uitest_agent'

export const UI_AGENT_PREVIEW_PATH = `${UI_AUTOMATION_BASE}/agent/preview`
export const UI_RECORDER_PREVIEW_PATH = `${UI_AUTOMATION_BASE}/recorder/preview`

export function buildAgentPreviewWsUrl(agentId: number | string) {
  const token = getToken()
  const httpBase = resolveUiAgentApiBase()
  const wsBase = httpBase.replace(/^http/i, 'ws')
  const path = `${UI_AGENT_PREVIEW_PATH}/view/${agentId}`
  const q = token ? `?token=${encodeURIComponent(token)}` : ''
  return `${wsBase}${path}${q}`
}

export function buildEmbedPreviewWsUrl(sessionKey: string) {
  const token = getToken()
  const httpBase = resolveUiAgentApiBase()
  const wsBase = httpBase.replace(/^http/i, 'ws')
  const path = `${UI_RECORDER_PREVIEW_PATH}/stream/${encodeURIComponent(sessionKey)}`
  const q = token ? `?token=${encodeURIComponent(token)}` : ''
  return `${wsBase}${path}${q}`
}
