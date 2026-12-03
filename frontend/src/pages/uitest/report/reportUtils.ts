import type { UiAutoReport, UiJobRuntime, UiJobRuntimeStep } from '@/api/uitest/types'

export type UiReportDetailTab = 'overview' | 'cases' | 'logs' | 'attachments'

export interface UiReportCaseRow {
  index: number
  name: string
  module: string
  passed: boolean
  duration: string
  error: string
  step?: UiJobRuntimeStep
}

export function parseJsonRecord(text?: string | null): Record<string, unknown> {
  if (!text) return {}
  try {
    const parsed = JSON.parse(text)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export function formatReportDateTime(value?: string | null): string {
  if (!value) return '—'
  const normalized = value.replace('T', ' ').slice(0, 19)
  return normalized || '—'
}

export function formatReportDuration(seconds: number | null | undefined): string {
  if (seconds == null || Number.isNaN(seconds) || seconds <= 0) return '—'
  const sec = Math.round(seconds)
  if (sec < 60) return `${sec} 秒`
  const min = Math.floor(sec / 60)
  const rem = sec % 60
  return rem ? `${min} 分 ${rem} 秒` : `${min} 分`
}

export function buildCaseRows(steps: UiJobRuntimeStep[], moduleLabel: string): UiReportCaseRow[] {
  return steps.map((step, idx) => {
    const passed = step.status === 'done'
    const error = passed ? '—' : (step.log?.split('\n').find(Boolean) || '步骤执行失败')
    return {
      index: idx + 1,
      name: step.stepName || `步骤 ${idx + 1}`,
      module: step.component || moduleLabel,
      passed,
      duration: '—',
      error,
      step,
    }
  })
}

export function buildStepStats(steps: UiJobRuntimeStep[]) {
  const total = steps.length
  const passed = steps.filter((s) => s.status === 'done').length
  const failed = steps.filter((s) => s.status === 'fail').length
  const skipped = Math.max(0, total - passed - failed)
  const finished = passed + failed
  const passRate = finished ? Math.round((passed / finished) * 1000) / 10 : 0
  return { total, passed, failed, skipped, passRate }
}

export function resolveEnvironmentLabel(runtime: UiJobRuntime | null, dispatch: Record<string, unknown>): string {
  const browsers = Array.isArray(dispatch.browsers) ? dispatch.browsers : []
  const browserLabel = browsers.length ? `浏览器 ×${browsers.length}` : 'Chromium'
  const agentId = runtime?.agentId ?? dispatch.agentId
  const os = runtime?.job?.description || ''
  if (os) return `${os} / ${browserLabel}`
  if (agentId) return `实例 #${agentId} / ${browserLabel}`
  return browserLabel
}

export function resolveExecutorLabel(report: UiAutoReport | null, runtime: UiJobRuntime | null): string {
  const fromJob = runtime?.job?.created_by?.name
  if (fromJob) return fromJob
  const fromReport = (report as UiAutoReport & { created_by?: { name?: string } })?.created_by?.name
  return fromReport || '—'
}

export function reportStatusHeadline(status?: string | null): string {
  if (status === 'passed') return '执行完成'
  if (status === 'failed') return '执行失败'
  if (status === 'draft') return '报告草稿'
  return '测试报告'
}
