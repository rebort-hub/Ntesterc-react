export type AiGenMethod = 'doc' | 'info' | 'existing'

export type AiCaseCategory = 'all' | 'normal' | 'abnormal' | 'boundary' | 'security' | 'performance'

export type AiCasePriority = 'P0' | 'P1' | 'P2'

export interface AiApiParamRow {
  name: string
  type: string
  required: boolean
  description: string
}

export interface AiGeneratedCaseRow {
  id: string
  name: string
  caseType: string
  category: string
  priority: AiCasePriority
  status: string
  method: string
  path: string
  headers: Record<string, string>
  body: Record<string, unknown>
  expectedStatus: number
  assertion: string
  request_id?: number | null
  source?: Record<string, unknown>
}

export interface AiAssertionRow {
  id: string
  expression: string
  assertType: string
  expected: string
  description: string
  level: 'required' | 'recommended' | 'optional'
}

export interface AiFailedCaseRow {
  id: string
  run_log_id?: number
  name: string
  method: string
  path: string
  status: 'failed'
  failedAt: string
  errorMessage: string
}

export interface AiRepairHistoryRow {
  id: string
  repairedAt: string
  caseName: string
  reason: string
  content: string
  repairedBy: string
  status: string
}

export interface AiWorkspaceDraftSummary {
  id: number
  project_id: number
  draft_type: 'cases' | 'pytest'
  source: 'orchestration' | 'panel'
  title: string
  batch_key: string
  draft_status: string
  session_id?: number | null
  total_cases?: number
  output_file?: string
  created_time: string
}

export interface AiPytestArtifactFile {
  name: string
  relative_path: string
  size: number
  modified_time: string
}

export interface AiPytestArtifactsResult {
  project_id: number
  test_dir: string
  scripts: AiPytestArtifactFile[]
  reports: AiPytestArtifactFile[]
}

export interface AiPytestArtifactPreview {
  project_id: number
  relative_path: string
  absolute_path: string
  name: string
  size: number
  modified_time: string
  content: string
  is_report: boolean
}

/** @deprecated pytest 已改为目录直读，保留类型兼容 */
export interface AiPytestDraftPreview {
  draft_id: number
  title: string
  source: string
  draft_status: string
  output_file: string
  total_cases: number
  groups: string[]
  script_content: string
}

export interface AiDraftCasesImportResult {
  draft_id: number
  title: string
  source: string
  cases: AiGeneratedCaseRow[]
  total: number
}
