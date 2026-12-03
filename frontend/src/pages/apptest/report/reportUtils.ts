import type { AppExecutionResultSummary, AppExecutionStepResult } from '@/api/apptest/types'

export type AppReportDetailTab = 'overview' | 'steps' | 'logs'

export function parseReportSummary(raw?: string | null): AppExecutionResultSummary | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') return null
    const nested = parsed.result
    if (nested && typeof nested === 'object') {
      return nested as AppExecutionResultSummary
    }
    return parsed as AppExecutionResultSummary
  } catch {
    return null
  }
}

export function buildStepStats(steps: AppExecutionStepResult[]) {
  const passed = steps.filter((s) => s.ok !== false).length
  const failed = steps.filter((s) => s.ok === false).length
  const total = steps.length
  const passRate = total ? Math.round((passed / total) * 1000) / 10 : 0
  return { total, passed, failed, passRate }
}

export function reportStatusHeadline(status?: string | null) {
  if (status === 'passed') return '测试通过'
  if (status === 'failed') return '测试失败'
  return '测试报告'
}
