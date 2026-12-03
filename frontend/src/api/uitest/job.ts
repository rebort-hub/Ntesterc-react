import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import type { UiJobExecuteBody, UiJobRunOptions, UiJobRuntime } from './types'
import { UI_AUTOMATION_BASE } from './constants'

const API_PATH = `${UI_AUTOMATION_BASE}/job`
const crud = createFlatCrudMethods(API_PATH)

/** UI 自动化任务列表 */
export function fetchListUiJob(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** UI 自动化任务详情 */
export function fetchDetailUiJob(id: number) {
  return crud.detail(id)
}

/** 创建 UI 自动化任务 */
export function fetchCreateUiJob(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 UI 自动化任务 */
export function fetchUpdateUiJob(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 UI 自动化任务（默认移入回收站） */
export function fetchDeleteUiJob(ids: number[], permanent = false) {
  return request({
    data: ids,
    method: 'delete',
    params: { permanent },
    url: `${API_PATH}/delete`,
  })
}

/** 从回收站恢复执行任务 */
export function fetchRestoreUiJob(id: number) {
  return request({
    method: 'post',
    url: `${API_PATH}/restore/${id}`,
  })
}

/** 运行 UI 自动化任务 */
export function fetchRunUiJob(id: number, options?: UiJobRunOptions) {
  return request({ 
    data: options, 
    method: 'post', 
    url: `${API_PATH}/run/${id}` 
  })
}

/** 执行 UI 自动化用例任务 */
export function fetchExecuteUiJob(data: UiJobExecuteBody) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/execute` 
  })
}

/** 获取任务运行时信息 */
export function fetchUiJobRuntime(id: number) {
  return request<UiJobRuntime>({ 
    method: 'get', 
    url: `${API_PATH}/runtime/${id}` 
  })
}

/** 终止 UI 自动化任务 */
export function fetchTerminateUiJob(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/terminate/${id}` 
  })
}

const UiAutoJobAPI = {
  listJob: fetchListUiJob,
  detailJob: fetchDetailUiJob,
  createJob: fetchCreateUiJob,
  updateJob: fetchUpdateUiJob,
  deleteJob: fetchDeleteUiJob,
  restoreJob: fetchRestoreUiJob,
  runJob: fetchRunUiJob,
  executeJob: fetchExecuteUiJob,
  jobRuntime: fetchUiJobRuntime,
  terminateJob: fetchTerminateUiJob,
}

export default UiAutoJobAPI

export const listUiJobApi = fetchListUiJob
export const detailUiJobApi = fetchDetailUiJob
export const createUiJobApi = fetchCreateUiJob
export const updateUiJobApi = fetchUpdateUiJob
export const deleteUiJobApi = fetchDeleteUiJob
export const restoreUiJobApi = fetchRestoreUiJob
export const runUiJobApi = fetchRunUiJob
export const executeUiJobApi = fetchExecuteUiJob
export const uiJobRuntimeApi = fetchUiJobRuntime
export const terminateUiJobApi = fetchTerminateUiJob
