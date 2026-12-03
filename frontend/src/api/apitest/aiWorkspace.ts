import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'
import type {
  AiAssertionRow,
  AiDraftCasesImportResult,
  AiFailedCaseRow,
  AiGeneratedCaseRow,
  AiGenMethod,
  AiPytestArtifactPreview,
  AiPytestArtifactsResult,
  AiPytestDraftPreview,
  AiWorkspaceDraftSummary,
} from '@/pages/apitest/center/components/ai-workspace/types'

const BASE = `${API_AUTOMATION_BASE}/ai-orchestration`

export interface AiRequestOption {
  id: number
  folder_id?: number | null
  name: string
  method: string
  path: string
  description?: string
}

export interface AiRequestPreview {
  id: number
  project_id: number
  method: string
  path: string
  title: string
  description: string
  parameters: Array<{ name: string; type: string; required: boolean; description: string; in?: string }>
  response_sample: string
  asserts?: unknown[]
}

export interface AiGenerateCasesResult {
  cases: AiGeneratedCaseRow[]
  total: number
  duration_ms: number
  preview: AiRequestPreview | null
  draft_id?: number | null
}

export interface AiFailureDetail {
  run_log_id: number
  name: string
  method: string
  path: string
  http_status: string | number
  error_message: string
  response_body: string
  response_headers: string
  root_cause: string
  causes: Array<{ label: string; percent: number }>
  logs: Array<{ time: string; level: string; msg: string }>
  run_type?: string
  target_id?: number | null
}

export interface AiRepairPatchResult {
  run_log_id: number
  target_id?: number | null
  run_type?: string
  before: string
  after: string
  summary: string
  alternatives: Array<{ label: string; summary: string; after: string }>
}

export function fetchAiWorkspaceRequests(projectId: number, folderId?: number) {
  return request<AiRequestOption[]>({
    method: 'get',
    url: `${BASE}/requests`,
    params: { project_id: projectId, ...(folderId ? { folder_id: folderId } : {}) },
  })
}

export function fetchAiWorkspaceRequestPreview(requestId: number) {
  return request<AiRequestPreview>({
    method: 'get',
    url: `${BASE}/requests/${requestId}/preview`,
  })
}

export function fetchAiGenerateCases(data: {
  project_id: number
  gen_method: AiGenMethod
  request_id?: number
  spec_path?: string
  include_security?: boolean
  include_perf?: boolean
  include_biz?: boolean
  case_count?: number
}) {
  return request<AiGenerateCasesResult>({
    method: 'post',
    url: `${BASE}/generate-cases`,
    data,
  })
}

export function fetchAiGenerateAssertions(data: {
  project_id: number
  request_id?: number
  response_json: string
  assert_types: string[]
  strategy: string
  biz_rules?: string
}) {
  return request<{ assertions: AiAssertionRow[]; total: number }>({
    method: 'post',
    url: `${BASE}/generate-assertions`,
    data,
  })
}

export function fetchAiFailedCases(projectId: number, keyword?: string) {
  return request<AiFailedCaseRow[]>({
    method: 'get',
    url: `${BASE}/failed-cases`,
    params: { project_id: projectId, keyword },
  })
}

export function fetchAiFailureDetail(runLogId: number) {
  return request<AiFailureDetail>({
    method: 'get',
    url: `${BASE}/failed-cases/${runLogId}/detail`,
  })
}

export function fetchAiGenerateRepairPatch(data: { run_log_id: number; repair_all?: boolean }) {
  return request<AiRepairPatchResult>({
    method: 'post',
    url: `${BASE}/generate-repair-patch`,
    data,
  })
}

export function fetchAiApplyRepairPatch(data: {
  run_log_id: number
  patch_after: string
  apply_scope?: 'single' | 'all'
  commit_msg?: string
}) {
  return request<{ case_id: number; message: string }>({
    method: 'post',
    url: `${BASE}/apply-repair-patch`,
    data,
  })
}

export type AiAdoptTargetType = 'test_case' | 'collection'

export function fetchAiAdoptCases(data: {
  project_id: number
  target_type: AiAdoptTargetType
  folder_id?: number | null
  collection_id?: number | null
  mark_active?: boolean
  cases: AiGeneratedCaseRow[]
  draft_id?: number | null
}) {
  return request<{ created_ids: number[]; count: number }>({
    method: 'post',
    url: `${BASE}/adopt-cases`,
    data,
  })
}

export function fetchAiWorkspaceDrafts(
  projectId: number,
  params?: { draft_type?: 'cases' | 'pytest'; draft_status?: string; source?: 'orchestration' | 'panel' },
) {
  return request<AiWorkspaceDraftSummary[]>({
    method: 'get',
    url: `${BASE}/workspace-drafts`,
    params: { project_id: projectId, ...params },
  })
}

export function fetchAiImportDraftCases(draftId: number) {
  return request<AiDraftCasesImportResult>({
    method: 'get',
    url: `${BASE}/workspace-drafts/${draftId}/cases`,
  })
}

export function fetchAiPytestArtifacts(projectId: number) {
  return request<AiPytestArtifactsResult>({
    method: 'get',
    url: `${BASE}/pytest-artifacts`,
    params: { project_id: projectId },
  })
}

export function fetchAiPytestArtifactPreview(projectId: number, relativePath: string) {
  return request<AiPytestArtifactPreview>({
    method: 'get',
    url: `${BASE}/pytest-artifacts/preview`,
    params: { project_id: projectId, relative_path: relativePath },
  })
}

/** @deprecated 使用 fetchAiPytestArtifactPreview */
export function fetchAiPytestDraftPreview(draftId: number) {
  return request<AiPytestDraftPreview>({
    method: 'get',
    url: `${BASE}/workspace-drafts/${draftId}/pytest`,
  })
}

export function fetchAiDismissWorkspaceDraft(draftId: number) {
  return request<void>({
    method: 'post',
    url: `${BASE}/workspace-drafts/${draftId}/dismiss`,
  })
}

export function fetchAiAdoptPytest(data: {
  project_id: number
  relative_path: string
  folder_id?: number | null
  name?: string
  mark_active?: boolean
}) {
  return request<{ case_id: number; relative_path: string; absolute_path: string }>({
    method: 'post',
    url: `${BASE}/adopt-pytest`,
    data,
  })
}

export function fetchAiApplyAssertions(data: {
  project_id: number
  request_id: number
  assertions: AiAssertionRow[]
  replace?: boolean
  sync_linked_cases?: boolean
}) {
  return request<{
    request_id: number
    assert_count: number
    applied_count: number
    updated_case_ids: number[]
  }>({
    method: 'post',
    url: `${BASE}/apply-assertions`,
    data,
  })
}

const ApiAutoAiWorkspaceAPI = {
  listRequests: fetchAiWorkspaceRequests,
  requestPreview: fetchAiWorkspaceRequestPreview,
  generateCases: fetchAiGenerateCases,
  generateAssertions: fetchAiGenerateAssertions,
  listFailedCases: fetchAiFailedCases,
  failureDetail: fetchAiFailureDetail,
  generateRepairPatch: fetchAiGenerateRepairPatch,
  applyRepairPatch: fetchAiApplyRepairPatch,
  adoptCases: fetchAiAdoptCases,
  applyAssertions: fetchAiApplyAssertions,
  listDrafts: fetchAiWorkspaceDrafts,
  importDraftCases: fetchAiImportDraftCases,
  listPytestArtifacts: fetchAiPytestArtifacts,
  pytestArtifactPreview: fetchAiPytestArtifactPreview,
  dismissDraft: fetchAiDismissWorkspaceDraft,
  adoptPytest: fetchAiAdoptPytest,
}

export default ApiAutoAiWorkspaceAPI
