import { request } from '@/api/request'
import { UI_AUTOMATION_BASE } from './constants'

export interface UiTestDatasetItem {
  id: number
  project_id: number
  name: string
  description?: string
  fields_schema: Array<Record<string, unknown>>
  records: Array<Record<string, unknown>>
  record_count: number
}

export interface UiTestParamItem {
  id: number
  project_id: number
  name: string
  param_type: string
  default_value?: string
  description?: string
  source?: string
}

export interface UiBuiltinParamItem {
  name: string
  param_type: string
  default_value?: string
  description?: string
}

export function fetchUiBuiltinParams() {
  return request<{ items: UiBuiltinParamItem[] }>({
    method: 'get',
    url: `${UI_AUTOMATION_BASE}/test-data/builtin-params`,
  })
}

export function fetchUiTestDatasets(projectId: number, keyword?: string) {
  return request<{ items: UiTestDatasetItem[]; total: number }>({
    method: 'get',
    url: `${UI_AUTOMATION_BASE}/test-data/dataset/list`,
    params: { project_id: projectId, keyword },
  })
}

export function createUiTestDataset(payload: {
  project_id: number
  name: string
  description?: string
  fields_schema?: Array<Record<string, unknown>>
  records?: Array<Record<string, unknown>>
}) {
  return request({
    method: 'post',
    url: `${UI_AUTOMATION_BASE}/test-data/dataset/create`,
    data: payload,
  })
}

export function updateUiTestDataset(
  datasetId: number,
  payload: {
    project_id: number
    name: string
    description?: string
    fields_schema?: Array<Record<string, unknown>>
    records?: Array<Record<string, unknown>>
  },
) {
  return request({
    method: 'put',
    url: `${UI_AUTOMATION_BASE}/test-data/dataset/update/${datasetId}`,
    data: payload,
  })
}

export function deleteUiTestDataset(datasetId: number) {
  return request({
    method: 'delete',
    url: `${UI_AUTOMATION_BASE}/test-data/dataset/delete/${datasetId}`,
  })
}

export function fetchUiTestParams(projectId: number, keyword?: string) {
  return request<{ items: UiTestParamItem[]; total: number; builtin: UiBuiltinParamItem[] }>({
    method: 'get',
    url: `${UI_AUTOMATION_BASE}/test-data/param/list`,
    params: { project_id: projectId, keyword },
  })
}

export function createUiTestParam(payload: {
  project_id: number
  name: string
  param_type?: string
  default_value?: string
  description?: string
}) {
  return request({
    method: 'post',
    url: `${UI_AUTOMATION_BASE}/test-data/param/create`,
    data: payload,
  })
}

export function updateUiTestParam(
  paramId: number,
  payload: {
    project_id: number
    name: string
    param_type?: string
    default_value?: string
    description?: string
    source?: string
  },
) {
  return request({
    method: 'put',
    url: `${UI_AUTOMATION_BASE}/test-data/param/update/${paramId}`,
    data: payload,
  })
}

export function deleteUiTestParam(paramId: number) {
  return request({
    method: 'delete',
    url: `${UI_AUTOMATION_BASE}/test-data/param/delete/${paramId}`,
  })
}

export function seedUiBuiltinParams(projectId: number) {
  return request({
    method: 'post',
    url: `${UI_AUTOMATION_BASE}/test-data/param/seed-builtin/${projectId}`,
  })
}
