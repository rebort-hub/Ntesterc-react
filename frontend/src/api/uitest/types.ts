export interface UiReportSummaryQuery {
  projectId: number
  reportStatus?: string
  title?: string
  createdTime?: [string, string]
}

export interface UiAgentPairTokenResult {
  pairToken: string
  ttlSeconds: number
  expiresAt?: string
}

export type UiRecorderCaptureSource = 'chrome_extension' | 'playwright_codegen' | 'server_embed'

export interface UiRecorderEmbedStartPayload {
  url?: string | null
  agent_id?: number | null
  browser_remote_id?: number | null
  cdp_url?: string | null
  headless?: boolean
}

export interface UiRecorderEmbedStopPayload {
  agent_id?: number | null
}

export interface UiRecorderSessionPayload {
  project_id: number
  ttl_minutes?: number
  label?: string
  recorder_type?: 'visual' | 'browser' | 'desktop'
  capture_source?: UiRecorderCaptureSource
  start_url?: string | null
  target_meta?: Record<string, unknown> | null
}

export interface UiCodegenPreset {
  id: string
  label: string
  target: string
  extension: string
}

export interface UiRecorderImportScriptPayload {
  script: string
  replace_existing?: boolean
}

export interface UiRecorderImportPayload {
  step_ids?: number[]
  import_all?: boolean
  case_name?: string | null
  case_code?: string | null
  base_url?: string | null
}

export interface UiAutoProject {
  id: number
  name: string
  code: string
  base_url?: string | null
  local_path?: string | null
  owner_id?: number | null
  sort_order?: number
  status?: string
  description?: string | null
}

export interface UiAutoCase {
  id: number
  project_id: number
  name: string
  code: string
  browser_type: string
  case_status: string
  base_url?: string | null
  steps_json?: string | null
  suite_id?: number | null
  priority?: string
  case_type?: string
  flow_data?: string | null
  tags_json?: string | null
  is_recycled?: boolean
  status?: string
  description?: string | null
  created_time?: string | null
  updated_time?: string | null
}

export interface UiCaseSuite {
  id: number
  project_id: number
  parent_id?: number | null
  name: string
  sort_order?: number
  case_count?: number
  status?: string
  description?: string | null
}

export interface UiCaseSuiteTreeNode {
  id: number
  project_id: number
  parent_id?: number | null
  name: string
  sort_order?: number
  case_count?: number
  children?: UiCaseSuiteTreeNode[]
}

export interface UiElementPage {
  id: number
  project_id: number
  parent_id?: number | null
  name: string
  sort_order?: number
  element_count?: number
}

export interface UiElementPageTreeNode extends UiElementPage {
  children?: UiElementPageTreeNode[]
}

export interface UiAutoElement {
  id: number
  project_id: number
  page_id?: number | null
  name: string
  page_name?: string | null
  locator_strategy: string
  locator_value?: string | null
  element_type: string
  element_status: string
  tags_json?: string | null
  is_recycled?: boolean
  status?: string
  description?: string | null
}

export interface UiElementOption {
  id: number
  name: string
  page_name?: string | null
  locator_strategy: string
  locator_value?: string | null
  element_type: string
}

export interface UiRecorderSession {
  id?: number
  project_id: number
  session_key: string
  recorder_token: string
  session_status: string
  step_count?: number
  expires_at?: string | null
  label?: string | null
  recorder_type?: 'visual' | 'browser' | 'desktop' | string | null
  capture_source?: UiRecorderCaptureSource | string | null
  start_url?: string | null
  target_meta?: Record<string, unknown> | null
}

export interface UiRecorderStep {
  id: number
  session_id: number
  step_order: number
  action: string
  selector?: Record<string, unknown>
  value?: string | null
  page_url?: string | null
  screenshot_url?: string | null
  recorded_at?: string | null
  meta?: Record<string, unknown>
}

export interface UiAutoAgent {
  id: number
  name: string
  agent_key: string
  host_name?: string | null
  agent_version?: string | null
  browser_type: string
  agent_status: string
  agent_token?: string
  concurrency?: number
  labels_json?: string | null
  status?: string
  description?: string | null
  is_online?: boolean
  updated_time?: string | null
  instance_code?: string | null
  cdp_url?: string | null
  current_url?: string | null
  viewport_width?: number | null
  viewport_height?: number | null
  os_name?: string | null
  ip_address?: string | null
  preview_image_url?: string | null
  metrics_json?: string | null
}

export interface UiAutoJob {
  id: number
  project_id: number
  name: string
  job_status: string
  case_id?: number | null
  agent_id?: number | null
  result_summary?: string | null
  dispatch_json?: string | null
  runtime_json?: string | null
  status?: string
  description?: string | null
  created_time?: string | null
  created_by?: { id?: number; name?: string } | null
  progress_percent?: number | null
  step_count?: number | null
  done_steps?: number | null
  is_recycled?: boolean
}

export interface UiJobPlannedStep {
  index: number
  stepName: string
  component?: string
}

export interface UiJobRuntimeStep {
  index: number
  stepName: string
  status: 'done' | 'fail' | 'running' | 'pending'
  log?: string
  beforeImg?: string
  afterImg?: string
  video?: string
  trace?: string
  browser?: number
  caseId?: number
  assertResult?: unknown[]
  time?: string
  component?: string
}

export interface UiJobRuntimeVideo {
  browser?: number | string
  url: string
  stepName?: string
}

export interface UiJobRuntime {
  job: UiAutoJob
  agentId?: number | null
  steps: UiJobRuntimeStep[]
  plannedSteps?: UiJobPlannedStep[]
  logs: Array<{ time?: string; message?: string; browser?: number }>
  stepCount: number
  doneSteps: number
  failSteps: number
  cancelled?: boolean
  dispatchMode?: string
  videos?: UiJobRuntimeVideo[]
  traceUrl?: string
}

export interface UiJobRunOptions {
  target?: 'cloud' | 'local' | 'remote'
  browsers?: number[]
  browser_run_mode?: number
  browser_instance_ids?: number[]
  browser_remote_ids?: number[]
  agent_id?: number
  width?: number
  height?: number
}

export interface UiJobExecuteBody {
  project_id: number
  name: string
  case_ids: number[]
  target?: 'cloud' | 'local' | 'remote'
  browsers?: number[]
  browser_run_mode?: number
  browser_instance_ids?: number[]
  browser_remote_ids?: number[]
  description?: string
}

export interface UiAutoReport {
  id: number
  project_id: number
  title: string
  report_type: string
  report_status: string
  job_id?: number | null
  status?: string
  description?: string | null
  created_time?: string | null
  stepCount?: number
  failSteps?: number
}

export interface UiReportSummaryStats {
  total: number
  passed: number
  failed: number
  draft: number
  passRate: number
}

export interface UiReportSummary {
  stats: UiReportSummaryStats
  trendDaily: {
    dates: string[]
    passed: number[]
    failed: number[]
    total: number[]
  }
  statusDist: Array<{ name: string; value: number }>
  failTop: Array<{ name: string; count: number }>
  recentReports: UiAutoReport[]
}
