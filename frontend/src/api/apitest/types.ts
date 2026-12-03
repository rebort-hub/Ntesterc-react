/** 接口自动化 — 通用类型 */

export interface ApiAutoProject {
  id: number
  name: string
  code?: string
  description?: string | null
  status?: string
  created_time?: string
}

export interface ApiAutoEnvironment {
  id: number
  project_id: number
  name: string
  code: string
  base_url: string
  verify_ssl?: boolean
  variables?: Record<string, unknown> | Array<Record<string, unknown>> | null
  env_group?: string
  is_current?: boolean
  sort_order?: number
}

export interface ApiAutoFolderTreeNode {
  id: number
  name: string
  parent_id?: number | null
  children?: ApiAutoFolderTreeNode[]
}

export interface ApiAutoRequestRunPayload {
  environment_id?: number
  extra_vars?: Record<string, unknown>
  save_snapshot?: boolean
  snapshot_tag?: string | null
  auth_profile_id?: number
}

export interface ApiAutoCollectionRunPayload {
  environment_id?: number
  extra_vars?: Record<string, unknown>
}

export interface ApiAutoDashboardOverview {
  project_id: number
  project_name: string
  counts: {
    requests: number
    test_cases: number
    collections: number
    environments: number
    auth_profiles: number
  }
  run_stats: {
    total_runs: number
    passed: number
    failed: number
    error: number
    running: number
    success_rate: number
    by_status: Record<string, number>
  }
  batch_stats?: {
    total_executions: number
    passed: number
    failed: number
    running: number
    pending: number
    pass_rate: number
    by_status: Record<string, number>
  }
  trend_7d?: Array<{
    date: string
    passed: number
    failed: number
    total: number
  }>
}

export interface ApiAutoCenterSummary {
  request_total: number
  folder_total: number
  method_distribution: Array<{ method: string; count: number }>
  status_distribution: Array<{ request_status: string; count: number }>
  recent_runs: number
}

export interface ApiAutoRunLogListQuery {
  project_id: number
  run_type?: string
  limit?: number
  [key: string]: unknown
}

export interface ApiAutoRunReportRow {
  id: number
  project_id: number
  report_type: string
  source_id?: number | null
  execution_id?: number | null
  title: string
  summary?: string | null
  report_status: string
  created_time?: string
}

export interface ApiAutoRunReportComparePayload {
  left_execution_id: number
  right_execution_id: number
}

export interface ApiAutoPublishTransitionPayload {
  resource_type: 'request' | 'test_case' | 'collection' | 'run_batch'
  resource_id: number
  action: 'submit_review' | 'approve' | 'reject' | 'deprecate' | 'reactivate'
  remark?: string | null
}

export interface ApiAutoSyncTargetPayload {
  project_id: number
  target_type: string
  name?: string
  base_url?: string
  api_token_cipher?: string
  extra?: Record<string, unknown>
}

export interface ApiAutoSyncPushPayload {
  sync_target_id: number
  include_collections?: boolean
  request_ids?: number[]
  collection_ids?: number[]
  source_name?: string
  sync_mode?: 'collection' | 'single' | 'tag'
  tag_filter?: string
}

export interface ApiAutoSyncOpenApiImportPayload {
  openapi_export_url: string
  bearer_token?: string
  folder_id?: number
  environment_name?: string
}

export interface ApiAutoStressRunPayload {
  environment_id?: number
  auth_profile_id?: number
  concurrency?: number
  total_requests?: number
  extra_vars?: Record<string, unknown>
  distributed?: boolean
}

export interface ApiAutoServiceProfilePayload {
  project_id: number
  name: string
  code?: string
  profile_type?: string
  connection_config: Record<string, unknown>
  profile_status?: string
  remark?: string | null
}

export interface ApiAutoRunPlanPayload {
  project_id: number
  name: string
  code?: string
  batch_id: number
  environment_ids?: number[]
  execute_strategy?: 'parallel_environments' | 'sequential_environments'
  runtime_overrides?: Record<string, unknown>
  plan_status?: string
  description?: string | null
}

export interface ApiAutoRunPlanRunPayload {
  runtime_overrides?: Record<string, unknown>
  async_mode?: boolean
}

export interface ApiAutoRunBatchItem {
  type: 'request' | 'test_case' | 'collection'
  target_id: number
  order?: number
  enabled?: boolean
  name?: string
}

export interface ApiAutoRunBatchPayload {
  project_id: number
  name: string
  code?: string
  items?: ApiAutoRunBatchItem[]
  environment_id?: number | null
  runtime_overrides?: Record<string, unknown>
  fail_fast?: boolean
  retry_policy?: { count?: number; interval_ms?: number }
  publish_gate?: boolean
  batch_status?: string
  description?: string | null
  schedule_config?: {
    enabled?: boolean
    cron?: string
    timezone?: string
  } | null
  notify_config?: {
    enabled?: boolean
    channel_id?: number
    channel_code?: string
    scope_type?: string
    project_id?: number | null
    when?: 'always' | 'on_success' | 'on_failure'
    recipients?: string[]
    msg_type?: string
    title_template?: string
    content_template?: string
  } | null
}

export interface ApiAutoRunBatchRunPayload {
  environment_id?: number
  runtime_overrides?: Record<string, unknown>
  async_mode?: boolean
  distributed?: boolean
}

export interface ApiAutoMockRulePayload {
  rule_key?: string
  request_id?: number
  name?: string
  method?: string
  path_pattern?: string
  enabled?: boolean
  status_code?: number
  delay_ms?: number
  response_headers?: Record<string, string>
  response_body?: string
  sort_order?: number
}

export interface ApiAutoMockSyncPayload {
  collection_id: number
  mock_config: {
    enabled: boolean
    tag: string
    base_path: string
  }
  rules: ApiAutoMockRulePayload[]
}

export interface ApiAutoExtensionActionPayload {
  project_id: number
  name: string
  action_type?: string
  script?: string | null
  config?: Record<string, unknown> | null
  description?: string | null
  action_status?: string
}

export type ApiAutoExportFormat = 'openapi' | 'markdown' | 'project_json'

export interface ApiAutoCaptureSessionPayload {
  project_id: number
  ttl_minutes?: number
  label?: string
}

export interface ApiAutoCaptureImportPayload {
  entry_ids?: number[]
  folder_id?: number | null
  import_all?: boolean
}
