import type { StudioTreeNodeBase } from '@/components/core/tree/StudioTree'
import { loadReportDraft, triggerLabel } from './useApiReportDraft'

export interface RunLogRaw {
  id: number
  run_type?: string
  run_status?: string
  target_id?: number | null
  target_name?: string | null
  environment_id?: number | null
  duration_ms?: number | null
  created_time?: string | null
  response_snapshot?: unknown
  error_message?: string | null
}

export interface ReportListRow {
  id: number
  status?: string
  run_display_status?: string
  collection_id?: number | null
  collection_name?: string | null
  environment_id?: number | null
  environment_name?: string | null
  duration_ms?: number | null
  created_at?: string | null
  total_steps?: number | null
  failed_steps?: number | null
}

export interface ReportTreeNode extends StudioTreeNodeBase {
  runId?: number
  isGroup?: boolean
  row?: ReportListRow
}

export interface StepRow {
  request_id: number | string
  uid: string
  step_index?: number
  step_name?: string
  name: string
  method: string
  path: string
  request_url?: string
  ok: boolean
  skipped?: boolean
  duration_ms: number | string
  status_code?: number | null
  error: string
}

export interface CaseRow {
  case_id: number | string
  code: string
  name: string
  priority?: string
  request_id?: number | null
  ok: boolean
  skipped?: boolean
  duration_ms: number | string
  status_code?: number | null
  error: string
}

export interface TestCaseBrief {
  id: number
  name?: string
  code?: string
  case_code?: string
  priority?: string
  request_id?: number | null
  http_request_id?: number | null
}

export interface CollectionReportContext {
  linkedCaseIds: number[]
  linkedEnvIds: number[]
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

export function normalizeReportRow(
  row: RunLogRaw,
  envNameMap?: Map<number, string>,
): ReportListRow {
  const snap = asRecord(row.response_snapshot)
  const steps = Array.isArray(snap?.steps) ? snap!.steps : []
  const failed = steps.filter((s) => {
    const item = asRecord(s)
    const res = asRecord(item?.result)
    const err = String(item?.error || res?.error || '')
    return err || res?.ok === false || res?.passed === false
  }).length
  const total = steps.length || Number(snap?.step_count) || null
  const collectionId =
    row.run_type === 'collection' && row.target_id != null
      ? Number(row.target_id)
      : snap?.collection_id != null
        ? Number(snap.collection_id)
        : null
  const collectionName =
    row.target_name ||
    (snap?.collection_name != null ? String(snap.collection_name) : null) ||
    null
  const runStatus = String(row.run_status || '').toLowerCase()
  let displayStatus = runStatus
  if (total && failed > 0 && failed < total) displayStatus = 'partial'
  else if (!displayStatus && snap?.passed === false) displayStatus = 'failed'
  else if (!displayStatus && snap?.passed === true) displayStatus = 'passed'

  return {
    id: row.id,
    status: runStatus,
    run_display_status: displayStatus,
    collection_id: Number.isFinite(collectionId) ? collectionId : null,
    collection_name: collectionName,
    environment_id: row.environment_id ?? null,
    environment_name:
      row.environment_id != null ? envNameMap?.get(Number(row.environment_id)) || null : null,
    duration_ms: row.duration_ms ?? (snap?.duration_ms != null ? Number(snap.duration_ms) : null),
    created_at: row.created_time || null,
    total_steps: total,
    failed_steps: failed,
  }
}

export function rowDisplayStatus(row: ReportListRow): string {
  return row.run_display_status || row.status || 'unknown'
}

function stepOk(s: Record<string, unknown>, res: Record<string, unknown>): boolean {
  if (s.skipped) return true
  const err = String(s.error || res.error || '')
  return !err && res.ok !== false && res.passed !== false
}

export function enrichSteps(
  rawSteps: unknown[],
  httpRequestMap: Map<number, { name: string; method: string; url_path: string }>,
): StepRow[] {
  return rawSteps.map((item, index) => {
    const s = asRecord(item) || {}
    const rid = Number(s.request_id)
    const req = Number.isFinite(rid) ? httpRequestMap.get(rid) : undefined
    const res = asRecord(s.result) || {}
    const skipped = s.skipped === true
    const err = String(s.error || res.error || '')
    const ok = stepOk(s, res)
    const stepName = String(s.step_name || req?.name || `请求 #${rid || '—'}`)
    const stepIndex = s.step_index != null ? Number(s.step_index) : index
    return {
      request_id: rid || '—',
      uid: `${rid || 'x'}-${stepIndex}`,
      step_index: stepIndex,
      step_name: stepName,
      name: stepName,
      method: (req?.method || 'GET').toUpperCase(),
      path: req?.url_path || '/',
      request_url: String(res.request_url || ''),
      ok,
      skipped,
      duration_ms: skipped ? '—' : ((res.duration_ms as number) ?? '—'),
      status_code: (res.status_code as number) ?? null,
      error: skipped
        ? String(s.reason || '已跳过')
        : err || (ok ? '' : '断言或请求失败'),
    }
  })
}

export function enrichCases(
  caseLinks: number[],
  testCaseMap: Map<number, TestCaseBrief>,
  enrichedSteps: StepRow[],
): CaseRow[] {
  const stepByRequestId = new Map<number, StepRow>()
  for (const step of enrichedSteps) {
    const rid = Number(step.request_id)
    if (Number.isFinite(rid)) stepByRequestId.set(rid, step)
  }
  return caseLinks.map((caseId) => {
    const tc = testCaseMap.get(caseId)
    const rid = Number(tc?.request_id ?? tc?.http_request_id)
    const step = Number.isFinite(rid) ? stepByRequestId.get(rid) : undefined
    const skipped = step?.skipped
    const ok = step ? step.ok : false
    return {
      case_id: caseId,
      code: tc?.case_code || tc?.code || `TC-${caseId}`,
      name: tc?.name || `用例 #${caseId}`,
      priority: tc?.priority,
      request_id: Number.isFinite(rid) ? rid : null,
      ok: skipped ? true : ok,
      skipped,
      duration_ms: step?.duration_ms ?? '—',
      status_code: step?.status_code ?? null,
      error: step?.error || (!step ? '未执行' : ''),
    }
  })
}

export function uniqueApiRows(steps: StepRow[]): StepRow[] {
  const map = new Map<number, StepRow>()
  for (const step of steps) {
    const rid = Number(step.request_id)
    if (!Number.isFinite(rid)) continue
    const existing = map.get(rid)
    if (!existing) {
      map.set(rid, { ...step, name: step.step_name || step.name })
      continue
    }
    if (!step.ok && existing.ok) {
      map.set(rid, { ...step, name: step.step_name || step.name })
      continue
    }
    if (Number(step.duration_ms) > Number(existing.duration_ms)) {
      map.set(rid, { ...existing, duration_ms: step.duration_ms, status_code: step.status_code })
    }
  }
  return Array.from(map.values())
}

export function parseCollectionContext(col: Record<string, unknown> | null): CollectionReportContext {
  if (!col) return { linkedCaseIds: [], linkedEnvIds: [] }
  const mockConfig = asRecord(col.mock_config)
  const uiMeta = asRecord(mockConfig?.ui_meta)
  const linkedCaseIds = Array.isArray(col.case_links)
    ? col.case_links.map(Number).filter((n) => Number.isFinite(n))
    : Array.isArray(uiMeta?.linkedCaseIds)
      ? uiMeta!.linkedCaseIds.map(Number).filter((n) => Number.isFinite(n))
      : []
  const linkedEnvIds = Array.isArray(uiMeta?.linkedEnvIds)
    ? uiMeta!.linkedEnvIds.map(Number).filter((n) => Number.isFinite(n))
    : []
  return { linkedCaseIds, linkedEnvIds }
}

export function resolveEnvironmentNames(
  detail: Record<string, unknown> | null,
  selectedRow: ReportListRow | null,
  linkedEnvIds: number[],
  envNameMap: Map<number, string>,
): string {
  const envId = Number(detail?.environment_id ?? selectedRow?.environment_id)
  if (Number.isFinite(envId) && envId > 0) {
    return envNameMap.get(envId) || `环境 #${envId}`
  }
  const snap = asRecord(detail?.response_snapshot)
  if (snap?.environment_name) return String(snap.environment_name)
  if (linkedEnvIds.length) {
    return linkedEnvIds.map((id) => envNameMap.get(id) || `环境 #${id}`).join('、')
  }
  return selectedRow?.environment_name || '—'
}

export type ReportTreeMode = 'all' | 'time' | 'task' | 'env'

export function buildReportTree(
  rows: ReportListRow[],
  mode: ReportTreeMode,
  _projectId: number,
): ReportTreeNode[] {
  const leaf = (r: ReportListRow): ReportTreeNode => ({
    key: `run-${r.id}`,
    runId: r.id,
    row: r,
  })
  if (mode === 'all') {
    return [{ key: 'all', isGroup: true, children: rows.map(leaf) }]
  }
  if (mode === 'task') {
    const groups = new Map<string, ReportListRow[]>()
    for (const r of rows) {
      const k = r.collection_name || '未命名集合'
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k)!.push(r)
    }
    return Array.from(groups.entries()).map(([name, list]) => ({
      key: `task-${name}`,
      isGroup: true,
      children: list.map(leaf),
    }))
  }
  if (mode === 'env') {
    const groups = new Map<string, ReportListRow[]>()
    for (const r of rows) {
      const k = r.environment_name || '未指定环境'
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k)!.push(r)
    }
    return Array.from(groups.entries()).map(([name, list]) => ({
      key: `env-${name}`,
      isGroup: true,
      children: list.map(leaf),
    }))
  }
  const groups = new Map<string, ReportListRow[]>()
  for (const r of rows) {
    const day = (r.created_at || '').slice(0, 10) || '未知日期'
    if (!groups.has(day)) groups.set(day, [])
    groups.get(day)!.push(r)
  }
  return Array.from(groups.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([day, list]) => ({
      key: `day-${day}`,
      isGroup: true,
      children: list.map(leaf),
    }))
}

export function reportTriggerForRow(
  projectId: number,
  row: ReportListRow,
): string {
  const draft = loadReportDraft(projectId, row.id, row.collection_name || undefined)
  return triggerLabel(draft.trigger)
}
