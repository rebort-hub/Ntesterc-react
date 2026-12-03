import { request } from '@/api/request'
import type {
  CaseGenerationBootstrap,
  CaseGenerationDraft,
  CaseGenerationTask,
  CaseGenerationUploadResult,
} from './types'

export function getCaseGenerationBootstrapApi() {
  return request<CaseGenerationBootstrap>({
    method: 'get',
    url: '/case_generation/generation/bootstrap',
  })
}

export function uploadCaseGenerationSourceApi(file: File) {
  const form = new FormData()
  form.append('file', file)
  return request<CaseGenerationUploadResult>({
    method: 'post',
    url: '/case_generation/generation/sources/upload',
    data: form,
  })
}

export function createCaseGenerationTaskApi(data: Record<string, unknown>) {
  return request<CaseGenerationTask>({
    method: 'post',
    url: '/case_generation/generation/tasks/create',
    data,
  })
}

export function listCaseGenerationTasksApi(params?: Record<string, unknown>) {
  return request<{ items: CaseGenerationTask[]; total: number }>({
    method: 'get',
    url: '/case_generation/generation/tasks/list',
    params,
  })
}

export function getCaseGenerationTaskDetailApi(id: number) {
  return request<CaseGenerationTask>({
    method: 'get',
    url: `/case_generation/generation/tasks/detail/${id}`,
  })
}

export function listCaseGenerationDraftsApi(params?: Record<string, unknown>) {
  return request<{ items: CaseGenerationDraft[]; total: number }>({
    method: 'get',
    url: '/case_generation/generation/drafts/list',
    params,
  })
}

export function adoptCaseGenerationDraftsApi(
  draftIds: number[],
  options?: { moduleId?: number; adoptTarget?: string },
) {
  return request<{
    adopted: Array<{ draft_id: number; target: string; ref_id: number; title: string }>
    count: number
    adopt_target: string
  }>({
    method: 'post',
    url: '/case_generation/generation/drafts/adopt',
    data: {
      draft_ids: draftIds,
      module_id: options?.moduleId ?? null,
      adopt_target: options?.adoptTarget ?? 'project',
    },
  })
}

export function rejectCaseGenerationDraftsApi(draftIds: number[]) {
  return request<void>({
    method: 'post',
    url: '/case_generation/generation/drafts/reject',
    data: { draft_ids: draftIds },
  })
}
