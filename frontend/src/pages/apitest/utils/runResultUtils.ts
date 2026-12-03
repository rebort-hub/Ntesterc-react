export interface RunStepResult {
  step_index?: number
  step_name?: string
  request_id?: number
  result?: {
    passed?: boolean
    status_code?: number
    duration_ms?: number
    error?: string
  }
}

export interface RunSummary {
  run_log_id?: number
  passed?: boolean
  duration_ms?: number
  step_count?: number
  steps?: RunStepResult[]
  collection_id?: number
  collection_name?: string
  case_id?: number
  case_name?: string
}

export function unwrapRunSummary(res: unknown): RunSummary {
  if (!res || typeof res !== 'object') return {}
  const data = (res as { data?: Record<string, unknown> }).data
  const raw = (data && typeof data === 'object' ? data : res) as Record<string, unknown>
  return {
    run_log_id: Number(raw.run_log_id || (raw.run_log as { id?: number })?.id || 0) || undefined,
    passed: Boolean(raw.passed),
    duration_ms: Number(raw.duration_ms ?? 0) || undefined,
    step_count: Number(raw.step_count ?? 0) || undefined,
    steps: Array.isArray(raw.steps) ? (raw.steps as RunStepResult[]) : undefined,
    collection_id: raw.collection_id != null ? Number(raw.collection_id) : undefined,
    collection_name: String(raw.collection_name || ''),
    case_id: raw.case_id != null ? Number(raw.case_id) : undefined,
    case_name: String(raw.case_name || ''),
  }
}
