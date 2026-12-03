import type { AppPlatform } from './constants'

export interface AppAutoProject {
  id: number
  name: string
  code: string
  description?: string | null
  sort_order?: number
  owner_id?: number | null
}

export interface AppAutoCase {
  id: number
  project_id: number
  name: string
  code: string
  platform: AppPlatform
  case_status: string
  package_name?: string | null
  steps_json?: string | null
  suite_id?: number | null
  flow_data?: string | null
  description?: string | null
}

export interface AppCaseSuite {
  id: number
  project_id: number
  parent_id?: number | null
  name: string
  sort_order: number
  case_count?: number
  description?: string | null
}

export interface AppCaseSuiteTreeNode {
  id: number
  project_id: number
  parent_id?: number | null
  name: string
  sort_order: number
  case_count: number
  children?: AppCaseSuiteTreeNode[]
}

export interface AppAutoExecution {
  id: number
  project_id: number
  name: string
  run_status: string
  platform: AppPlatform
  device_id?: number | null
  case_id?: number | null
  progress: number
  result_summary?: string | null
  started_at?: string | null
  finished_at?: string | null
  is_recycled?: boolean
}

export interface AppExecutionStepResult {
  index?: number
  action?: string
  name?: string
  label?: string
  ok?: boolean
  detail?: string
  error?: string
}

export interface AppExecutionResultSummary {
  ok?: boolean
  message?: string
  total?: number
  passed?: number
  failed?: number
  engine?: string
  engine_label?: string
  steps?: AppExecutionStepResult[]
}

export interface AppReportDashboard {
  total_executions: number
  passed_executions: number
  failed_executions: number
  running_executions: number
  pass_rate: number
  total_reports: number
  by_platform: Record<string, number>
  recent_executions: Array<{
    id: number
    name: string
    run_status: string
    platform: string
    progress: number
    started_at?: string | null
    finished_at?: string | null
  }>
}

export interface AppAutoDevice {
  id: number
  project_id: number
  name: string
  code: string
  platform: AppPlatform
  device_kind: 'emulator' | 'real' | string
  udid: string
  device_name?: string | null
  host: string
  port?: number | null
  wda_port?: number | null
  os_version?: string | null
  connection_status: string
  session_task_id?: string | null
  device_status?: string
  last_seen_at?: string | null
  brand?: string | null
  file_path?: string | null
  device_info?: Record<string, unknown> | null
  agent_host_id?: number | null
  stream_mode?: string | null
  extra_config?: string | null
}

export type AppDeviceStreamMode = 'scrcpy' | 'adb' | 'wda' | 'hdc' | string

export interface AppDeviceAgentItem {
  id: string
  name: string
  hostName: string
  status: string
  osName: string
  agentVersion: string
  deviceCount: number
  lastHeartbeatAt: string
  projectId?: number | null
  capabilities?: Record<string, unknown>
}

export interface AppDeviceControlAction {
  action:
    | 'tap'
    | 'swipe'
    | 'text'
    | 'key'
    | 'home'
    | 'back'
    | 'recent'
    | 'rotate'
    | 'volume'
    | 'power'
    | string
  x?: number
  y?: number
  x2?: number
  y2?: number
  duration?: number
  text?: string
  keyCode?: string
  orientation?: number
  direction?: 'up' | 'down' | 'mute'
  relative?: boolean
  packageName?: string
}

export interface AppAgentPairTokenResult {
  pairToken: string
  ttlSeconds: number
  expiresAt?: string
  serverUrl?: string
  pairPayload?: string
  qrContent?: string
  windowsPairCmd?: string
  linuxPairCmd?: string
  devPairCmd?: string
}

export interface AppMonkeyTask {
  id: number
  project_id: number
  name: string
  code: string
  platform: AppPlatform
  device_id?: number | null
  package_name: string
  event_count: number
  throttle_ms: number
  seed?: number | null
  task_status: string
  progress: number
  result_summary?: string | null
  started_at?: string | null
  finished_at?: string | null
}

export interface AppAutoPerformance {
  id: number
  project_id: number
  name: string
  platform: AppPlatform
  device_id?: number | null
  package_name?: string | null
  sample_seconds: number
  session_status: string
  metrics_json?: string | null
  started_at?: string | null
  finished_at?: string | null
}

export interface AppAutoNetworkCapture {
  id: number
  project_id: number
  name: string
  platform: AppPlatform
  device_id?: number | null
  package_name?: string | null
  filter_host?: string | null
  capture_status: string
  summary_json?: string | null
  request_count: number
  started_at?: string | null
  finished_at?: string | null
}

export interface AppAutoReport {
  id: number
  project_id: number
  title: string
  report_type: string
  report_status: string
  execution_id?: number | null
  monkey_task_id?: number | null
  case_id?: number | null
  summary_json?: string | null
  html_content?: string | null
}

export interface AppAutoElementStrategy {
  id: number
  project_id: number
  name: string
  code: string
  platform: AppPlatform
  page_name?: string | null
  locator_type: string
  locator_value?: string | null
  timeout_ms: number
  strategy_status: string
}

export interface AppAutoLaunchTime {
  id: number
  project_id: number
  name: string
  platform: AppPlatform
  package_name: string
  cold_start_ms?: number | null
  warm_start_ms?: number | null
  status?: string
  description?: string | null
  created_time?: string
  updated_time?: string
}

export interface AppRecorderSession {
  id: number
  project_id: number
  session_key: string
  recorder_token: string
  session_status: string
  expires_at?: string | null
  step_count: number
  label?: string
  device_id?: number | null
  package_name?: string
  platform?: AppPlatform | string
  capture_source?: string
  recording?: boolean
}

export interface AppRecorderStep {
  id: number
  session_id: number
  step_order: number
  action: string
  locator?: Record<string, unknown>
  value?: string | null
  package_name?: string | null
  screenshot_url?: string | null
  recorded_at?: string | null
  meta?: Record<string, unknown>
}

export interface AppRecorderSessionPayload {
  project_id: number
  ttl_minutes?: number
  label?: string
  device_id?: number
  package_name?: string
  platform?: AppPlatform | string
  capture_source?: 'device_mirror' | 'manual'
}

export interface AppRecorderStepPushItem {
  step_order?: number
  action: string
  locator?: Record<string, unknown>
  value?: string
  package_name?: string
  screenshot_url?: string
  meta?: Record<string, unknown>
}

export interface AppRecorderStepBatchPayload {
  steps: AppRecorderStepPushItem[]
}

export interface AppRecorderStepUpdatePayload {
  action?: string
  locator?: Record<string, unknown>
  value?: string
  meta?: Record<string, unknown>
}

export interface AppRecorderCapturePayload {
  action: string
  x?: number
  y?: number
  x2?: number
  y2?: number
  duration?: number
  text?: string
  keyCode?: string
  packageName?: string
  locator_type?: string
  locator_value?: string
  meta?: Record<string, unknown>
}

export interface AppRecorderImportPayload {
  step_ids?: number[]
  import_all?: boolean
  case_name?: string
  case_code?: string
  package_name?: string
}

export interface AppRecorderSessionPatchPayload {
  label?: string
  package_name?: string
  device_id?: number
}

export interface AppRecorderReorderPayload {
  step_ids: number[]
}

export interface AppRecorderDebugExecutePayload {
  step_id: number
  device_id?: number
}

export interface AppRecorderDebugExecuteResult {
  ok: boolean
  step_id: number
  detail?: string
  result?: Record<string, unknown>
}

export interface AppRecorderUiElement {
  resource_id?: string
  text?: string
  content_desc?: string
  class?: string
  bounds?: string
  x?: number
  y?: number
  clickable?: boolean
}

export interface AppRecorderPickResult {
  found: boolean
  x: number
  y: number
  element?: AppRecorderUiElement
  locator_type?: string
  locator_value?: string
}
