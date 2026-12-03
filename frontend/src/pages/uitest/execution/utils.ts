import type { UiAutoJob } from '@/api/uitest/types'
import type { UiJobRuntime, UiJobRuntimeStep } from '@/api/uitest/types'
import { unwrapData, unwrapPageItems } from '../utils'

const TERMINAL_STEP_NAME = '执行结束'

const BROWSER_LABELS: Record<number, string> = {
  1: 'Chrome',
  2: 'Firefox',
  3: 'Edge',
  4: 'WebKit',
}

export interface UiJobSummary {
  target?: string
  caseIds?: number[]
  success?: boolean
  message?: string
  terminated?: boolean
}

export interface ExecutionStats {
  total: number
  passed: number
  failed: number
  passRate: number
  trends: {
    total: string | null
    passed: string | null
    failed: string | null
    passRate: string | null
  }
}

export function parseJsonField<T>(raw?: string | null): T | null {
  if (!raw?.trim()) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export function parseJobSummary(raw?: string | null): UiJobSummary {
  return parseJsonField<UiJobSummary>(raw) || {}
}

export function formatJobEnvironment(row: UiAutoJob): string {
  const dispatch = parseJsonField<{
    dispatchMode?: string
    browsers?: number[]
    browserRunMode?: number
    browserRemoteId?: number
    cdpUrl?: string
  }>(row.dispatch_json)
  const summary = parseJobSummary(row.result_summary)
  const target = (summary.target || dispatch?.dispatchMode || 'cloud').toLowerCase()
  const browsers = dispatch?.browsers?.length ? dispatch.browsers : [1]
  const browserText = browsers.map((id) => BROWSER_LABELS[id] || `Browser ${id}`).join(' / ')
  const modeText = dispatch?.browserRunMode === 1 ? '有头' : '无头'
  if (target === 'local') {
    return row.agent_id ? `执行节点 #${row.agent_id} / ${browserText}` : `执行节点 / ${browserText}`
  }
  if (target === 'remote' || dispatch?.dispatchMode === 'remote_cdp') {
    const remoteLabel = dispatch?.browserRemoteId ? `远程浏览器 #${dispatch.browserRemoteId}` : '远程浏览器'
    return `${remoteLabel} · CDP · ${modeText}`
  }
  return `平台托管 / ${browserText} · ${modeText}`
}

export function jobCaseCount(row: UiAutoJob): number {
  const summary = parseJobSummary(row.result_summary)
  if (summary.caseIds?.length) return summary.caseIds.length
  return row.case_id ? 1 : 0
}

export function jobPassRate(row: UiAutoJob): number | null {
  return jobProgressPercent(row)
}

function readApiProgressPercent(row: UiAutoJob & { progressPercent?: number | null }): number | null {
  const raw = row.progress_percent ?? row.progressPercent
  if (raw == null) return null
  const value = Number(raw)
  return Number.isFinite(value) ? value : null
}

export async function enrichJobsWithRuntime(
  jobs: UiAutoJob[],
  fetchRuntime: (id: number) => Promise<unknown>,
): Promise<UiAutoJob[]> {
  if (!jobs.length) return jobs
  return Promise.all(
    jobs.map(async (job) => {
      const cached = readApiProgressPercent(job)
      if (cached != null && (cached > 0 || job.job_status === 'passed')) {
        return { ...job, progress_percent: cached }
      }
      try {
        const res = await fetchRuntime(job.id)
        const runtime = unwrapData<UiJobRuntime>(res) ?? (res as UiJobRuntime)
        if (!runtime || typeof runtime !== 'object') {
          return cached != null ? { ...job, progress_percent: cached } : job
        }
        const progress = executionProgress(runtime)
        return {
          ...job,
          progress_percent: progress.percent,
          step_count: progress.total,
          done_steps: progress.done,
        }
      } catch {
        return cached != null ? { ...job, progress_percent: cached } : job
      }
    }),
  )
}

export function jobProgressPercent(row: UiAutoJob): number | null {
  const apiPercent = readApiProgressPercent(row)
  if (apiPercent != null) return apiPercent

  const runtime = parseJsonField<{ steps?: Array<{ status?: number | string; stepName?: string }> }>(
    row.runtime_json,
  )
  const dispatch = parseJsonField<{ script?: unknown[] }>(row.dispatch_json)
  const steps = (runtime?.steps || []).filter((step) => step && typeof step === 'object')
  const businessSteps = steps.filter((step) => String(step.stepName || '') !== TERMINAL_STEP_NAME)

  const plannedCount = Array.isArray(dispatch?.script) ? dispatch.script.length : 0
  const total = plannedCount || businessSteps.length
  if (!total) {
    if (row.job_status === 'passed') return 100
    if (
      row.job_status === 'failed' ||
      row.job_status === 'cancelled' ||
      row.job_status === 'running' ||
      row.job_status === 'pending'
    ) {
      return 0
    }
    return null
  }

  const done = businessSteps.filter((step) => {
    const status = step.status
    if (status === 'done' || status === 1 || status === '1') return true
    return Number(status) === 1
  }).length

  return Math.min(100, Math.round((done / total) * 1000) / 10)
}

export function jobExecutorName(row: UiAutoJob & { created_by?: { name?: string } | null }): string {
  return row.created_by?.name?.trim() || '—'
}

export function executionResultLabel(status?: string | null): string {
  if (status === 'passed') return '通过'
  if (status === 'failed') return '失败'
  if (status === 'cancelled') return '已取消'
  if (status === 'running') return '执行中'
  if (status === 'pending') return '待执行'
  return status || '—'
}

export function executionResultTone(status?: string | null) {
  if (status === 'passed') return 'secondary' as const
  if (status === 'failed') return 'danger' as const
  if (status === 'cancelled') return 'primary' as const
  if (status === 'running' || status === 'pending') return 'warning' as const
  return 'primary' as const
}

export function passRateTone(rate: number | null) {
  if (rate == null) return 'primary' as const
  if (rate >= 90) return 'secondary' as const
  if (rate >= 60) return 'warning' as const
  return 'danger' as const
}

export function isTerminalRuntimeStep(step?: Pick<UiJobRuntimeStep, 'stepName'> | null) {
  return String(step?.stepName || '') === TERMINAL_STEP_NAME
}

export function mergeExecutionSteps(runtime: UiJobRuntime | null): UiJobRuntimeStep[] {
  if (!runtime) return []
  const executed = runtime.steps.filter((step) => !isTerminalRuntimeStep(step))
  const planned = runtime.plannedSteps || []
  if (!planned.length) return executed

  const executedByName = new Map<string, UiJobRuntimeStep>()
  executed.forEach((step) => {
    executedByName.set(step.stepName, step)
  })

  return planned.map((plan, index) => {
    const matched =
      executed.find((step) => step.index === plan.index) ||
      executedByName.get(plan.stepName) ||
      executed[index]
    if (matched) {
      return {
        ...matched,
        index: plan.index,
        stepName: plan.stepName,
        component: plan.component,
      }
    }
    return {
      index: plan.index,
      stepName: plan.stepName,
      component: plan.component,
      status: 'pending',
      log: '',
      beforeImg: '',
      afterImg: '',
      time: '',
    }
  })
}

export function executionProgress(runtime: UiJobRuntime | null) {
  const total = runtime?.stepCount || mergeExecutionSteps(runtime).length || 0
  const done = runtime?.doneSteps || 0
  const fail = runtime?.failSteps || 0
  const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
  return { total, done, fail, percent }
}

export function stepStatusLabel(status: UiJobRuntimeStep['status']) {
  if (status === 'done') return '通过'
  if (status === 'fail') return '失败'
  if (status === 'running') return '执行中'
  return '待执行'
}

export function stepStatusTone(status: UiJobRuntimeStep['status']) {
  if (status === 'done') return 'secondary' as const
  if (status === 'fail') return 'danger' as const
  if (status === 'running') return 'warning' as const
  return 'primary' as const
}

export function unwrapPageResult<T>(res: unknown): { items: T[]; total: number } {
  const root = res as { data?: unknown; total?: number } | null
  const payload =
    root?.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as { items?: unknown; total?: number })
      : (root as { items?: unknown; total?: number } | null)
  const items = unwrapPageItems<T>(payload ?? res)
  const total = Number(payload?.total ?? (root as { total?: number })?.total ?? items.length)
  return { items, total }
}

function weekTrend(rows: UiAutoJob[], pick: (row: UiAutoJob) => boolean): string | null {
  const now = Date.now()
  const weekMs = 7 * 24 * 60 * 60 * 1000
  let current = 0
  let previous = 0
  rows.forEach((row) => {
    const time = Date.parse(String(row.created_time || ''))
    if (Number.isNaN(time) || !pick(row)) return
    if (time >= now - weekMs) current += 1
    else if (time >= now - weekMs * 2) previous += 1
  })
  if (previous <= 0) return null
  const delta = ((current - previous) / previous) * 100
  const sign = delta >= 0 ? '+' : ''
  return `${sign}${delta.toFixed(1)}% 较上周`
}

export function computeExecutionStats(rows: UiAutoJob[]): ExecutionStats {
  const finished = rows.filter((row) => !['running', 'pending'].includes(String(row.job_status || '')))
  const passed = finished.filter((row) => row.job_status === 'passed').length
  const failed = finished.filter((row) => row.job_status === 'failed').length
  const total = finished.length
  const passRate = total > 0 ? Math.round((passed / total) * 10000) / 100 : 0
  const passRates = finished.map((row) => jobPassRate(row)).filter((rate): rate is number => rate != null)
  const avgPassRate = passRates.length
    ? Math.round((passRates.reduce((sum, rate) => sum + rate, 0) / passRates.length) * 100) / 100
    : passRate

  return {
    total,
    passed,
    failed,
    passRate: avgPassRate,
    trends: {
      total: weekTrend(finished, () => true),
      passed: weekTrend(finished, (row) => row.job_status === 'passed'),
      failed: weekTrend(finished, (row) => row.job_status === 'failed'),
      passRate: weekTrend(finished, (row) => (jobPassRate(row) ?? 0) >= 90),
    },
  }
}

export function buildJobListQuery(params: {
  projectId: number
  pageNo: number
  pageSize: number
  keyword?: string
  status?: string
  dateStart?: string
  dateEnd?: string
  runningOnly?: boolean
  isRecycled?: boolean
}) {
  const query: Record<string, unknown> = {
    project_id: params.projectId,
    page_no: params.pageNo,
    page_size: params.pageSize,
    is_recycled: params.isRecycled ?? false,
  }
  if (params.keyword?.trim()) query.name = params.keyword.trim()
  if (params.status && params.status !== '__all__') query.job_status = params.status
  if (params.dateStart && params.dateEnd) {
    query.created_time = [`${params.dateStart} 00:00:00`, `${params.dateEnd} 23:59:59`]
  }
  return query
}

export function filterHistoryRows(rows: UiAutoJob[]): UiAutoJob[] {
  return rows.filter(
    (row) =>
      row.is_recycled !== true &&
      row.job_status !== 'running' &&
      row.job_status !== 'pending',
  )
}

export function filterRunningRows(rows: UiAutoJob[]): UiAutoJob[] {
  return rows.filter((row) => row.job_status === 'running' || row.job_status === 'pending')
}
