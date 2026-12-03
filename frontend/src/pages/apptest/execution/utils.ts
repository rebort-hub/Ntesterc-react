import type { AppAutoExecution, AppExecutionResultSummary, AppExecutionStepResult } from '@/api/apptest/types'
import { formatExecutionStepLog, formatExecutionStepStatus } from '../utils/stepDisplay'

export type AppExecStepStatus = 'success' | 'failed' | 'running' | 'pending'

export interface AppExecLogLine {
  id: string
  time: string
  level: 'info' | 'error' | 'success'
  message: string
}

export function parseExecutionSummary(raw?: string | null): AppExecutionResultSummary | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as AppExecutionResultSummary
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export function formatExecutionDuration(
  started?: string | null,
  finished?: string | null,
): string {
  if (!started) return '—'
  const startMs = Date.parse(started)
  if (Number.isNaN(startMs)) return '—'
  const endMs = finished ? Date.parse(finished) : Date.now()
  if (Number.isNaN(endMs)) return '—'
  const sec = Math.max(0, Math.round((endMs - startMs) / 1000))
  if (sec < 60) return `${sec}s`
  const min = Math.floor(sec / 60)
  const rest = sec % 60
  return `${min}m ${rest}s`
}

export function resolveStepStatus(
  step: AppExecutionStepResult,
  runStatus: string,
  isLast: boolean,
): AppExecStepStatus {
  if (step.ok === false) return 'failed'
  if (step.ok === true) return 'success'
  if (runStatus === 'running' && isLast) return 'running'
  return 'pending'
}

export function buildExecutionLogs(
  execution: AppAutoExecution | null,
  summary: AppExecutionResultSummary | null,
): AppExecLogLine[] {
  if (!execution) return []
  const lines: AppExecLogLine[] = []
  const baseTime = execution.started_at ? new Date(execution.started_at) : new Date()
  lines.push({
    id: 'start',
    time: baseTime.toLocaleTimeString(),
    level: 'info',
    message: `开始执行：${execution.name}`,
  })
  const steps = summary?.steps ?? []
  steps.forEach((step, idx) => {
    const ok = step.ok !== false
    const stepIndex = step.index ?? idx
    const statusText = formatExecutionStepStatus(step, execution.run_status, idx === steps.length - 1)
    lines.push({
      id: `step-${idx}`,
      time: baseTime.toLocaleTimeString(),
      level: ok ? 'success' : 'error',
      message: `${formatExecutionStepLog(step, stepIndex)}（${statusText}）`,
    })
  })
  if (summary?.message) {
    lines.push({
      id: 'message',
      time: new Date(execution.finished_at || Date.now()).toLocaleTimeString(),
      level: 'error',
      message: summary.message,
    })
  }
  if (execution.run_status === 'passed') {
    lines.push({
      id: 'done-pass',
      time: new Date(execution.finished_at || Date.now()).toLocaleTimeString(),
      level: 'success',
      message: `执行完成：通过（${summary?.passed ?? steps.filter((s) => s.ok).length}/${summary?.total ?? steps.length}）`,
    })
  } else if (execution.run_status === 'failed') {
    lines.push({
      id: 'done-fail',
      time: new Date(execution.finished_at || Date.now()).toLocaleTimeString(),
      level: 'error',
      message: `执行完成：失败（${summary?.failed ?? steps.filter((s) => !s.ok).length} 步失败）`,
    })
  }
  return lines
}

export function filterRunningRows(rows: AppAutoExecution[]) {
  return rows.filter((r) => r.run_status === 'running' || r.run_status === 'pending')
}

export function filterHistoryRows(rows: AppAutoExecution[]) {
  return rows.filter(
    (r) =>
      r.is_recycled !== true && r.run_status !== 'running' && r.run_status !== 'pending',
  )
}

export function computeExecutionStats(rows: AppAutoExecution[]) {
  const passed = rows.filter((r) => r.run_status === 'passed').length
  const failed = rows.filter((r) => r.run_status === 'failed').length
  const running = rows.filter((r) => r.run_status === 'running' || r.run_status === 'pending').length
  const finished = passed + failed
  const passRate = finished ? Math.round((passed / finished) * 100) : 0
  return { total: rows.length, passed, failed, running, passRate }
}
