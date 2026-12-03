import { unwrapArray } from '../apitest/utils'
import {
  APP_AUTOMATION_BASE,
  APP_CASE_STATUS,
  APP_CONNECTION_STATUS,
  APP_DEVICE_KIND,
  APP_REPORT_STATUS,
  APP_REPORT_TYPE,
  APP_RUN_STATUS,
  APP_SESSION_STATUS,
  APP_STRATEGY_STATUS,
  APP_TASK_STATUS,
} from '@/api/apptest/constants'
import config from '@/config'
import { getToken } from '@/lib/auth'

export { unwrapArray, unwrapArray as unwrapPageItems }

export function unwrapData<T>(res: unknown): T | null {
  if (res == null) return null
  if (typeof res === 'object' && res !== null && 'data' in res) {
    return (res as { data: T }).data
  }
  return res as T
}

function labelFromOptions(
  options: readonly { label: string; value: string }[],
  value?: string | null,
) {
  if (!value) return '—'
  return options.find((o) => o.value === value)?.label ?? value
}

export function appCaseStatusLabel(value?: string | null) {
  return labelFromOptions(APP_CASE_STATUS, value)
}

export function appConnectionStatusLabel(value?: string | null) {
  return labelFromOptions(APP_CONNECTION_STATUS, value)
}

export function appRunStatusLabel(value?: string | null) {
  return labelFromOptions(APP_RUN_STATUS, value)
}

export function appTaskStatusLabel(value?: string | null) {
  return labelFromOptions(APP_TASK_STATUS, value)
}

export function appSessionStatusLabel(value?: string | null) {
  return labelFromOptions(APP_SESSION_STATUS, value)
}

export function appStrategyStatusLabel(value?: string | null) {
  return labelFromOptions(APP_STRATEGY_STATUS, value)
}

export function appReportStatusLabel(value?: string | null) {
  return labelFromOptions(APP_REPORT_STATUS, value)
}

export function appDeviceKindLabel(value?: string | null) {
  return labelFromOptions(APP_DEVICE_KIND, value)
}

export function appReportTypeLabel(value?: string | null) {
  return labelFromOptions(APP_REPORT_TYPE, value)
}

export function runStatusTone(status?: string) {
  if (status === 'passed' || status === 'success' || status === 'online' || status === 'active') {
    return 'secondary' as const
  }
  if (status === 'failed' || status === 'error' || status === 'unauthorized') {
    return 'danger' as const
  }
  if (status === 'running' || status === 'pending' || status === 'busy' || status === 'processing') {
    return 'warning' as const
  }
  return 'primary' as const
}

export function resolveAppAgentApiBase() {
  const raw = (config.apiBaseUrl || '/api/v1').trim()
  if (/^https?:\/\//i.test(raw)) return raw.replace(/\/$/, '')
  const prefix = raw.startsWith('/') ? raw : `/${raw}`
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${prefix}`.replace(/\/$/, '')
  }
  return prefix.replace(/\/$/, '')
}


export function buildAppDevicePreviewWsUrl(deviceId: number | string) {
  const token = getToken()
  const httpBase = resolveAppAgentApiBase()
  const wsBase = httpBase.replace(/^http/i, 'ws')
  const path = `${APP_AUTOMATION_BASE}/agent/preview/view/${deviceId}/${encodeURIComponent(token || '')}`
  return `${wsBase}${path}`
}

export const DEFAULT_CASE_STEPS = `[
  { "action": "launch_app", "package": "com.example.app" },
  { "action": "wait", "wait_mode": "seconds", "seconds": 2 },
  { "action": "tap", "x": 540, "y": 1200 },
  { "action": "input", "locator_type": "id", "locator_value": "username", "value": "demo_user" },
  { "action": "back" }
]`

export function prettyJsonString(raw?: string | null, fallback = '[]'): string {
  const text = raw?.trim()
  if (!text) return fallback
  try {
    return JSON.stringify(JSON.parse(text), null, 2)
  } catch {
    return text
  }
}

export function stepsJsonPreview(row: {
  flow_data?: string | null
  steps_json?: string | null
}): string {
  if (row.flow_data?.trim()) {
    try {
      const flow = JSON.parse(row.flow_data) as { script?: unknown[]; nodes?: unknown[] }
      if (Array.isArray(flow.nodes) && flow.nodes.length) {
        return JSON.stringify(flow.nodes, null, 2)
      }
      if (Array.isArray(flow.script) && flow.script.length) {
        return JSON.stringify(flow.script, null, 2)
      }
    } catch {
      /* fall through */
    }
  }
  return prettyJsonString(row.steps_json, DEFAULT_CASE_STEPS)
}
