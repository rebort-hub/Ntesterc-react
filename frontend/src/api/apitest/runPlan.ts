import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'
import type { ApiAutoRunPlanPayload, ApiAutoRunPlanRunPayload } from './types'

const API_PATH = `${API_AUTOMATION_BASE}/run_plan`

/** 运行计划列表 */
export function fetchListApiAutoRunPlan(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/list` 
  })
}

/** 运行计划详情 */
export function fetchDetailApiAutoRunPlan(id: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/detail/${id}` 
  })
}

/** 创建运行计划 */
export function fetchCreateApiAutoRunPlan(data: ApiAutoRunPlanPayload) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/create` 
  })
}

/** 更新运行计划 */
export function fetchUpdateApiAutoRunPlan(id: number, data: ApiAutoRunPlanPayload) {
  return request({ 
    data, 
    method: 'put', 
    url: `${API_PATH}/update/${id}` 
  })
}

/** 删除运行计划 */
export function fetchDeleteApiAutoRunPlan(ids: number[]) {
  return request({ 
    data: ids, 
    method: 'delete', 
    url: `${API_PATH}/delete` 
  })
}

/** 执行运行计划 */
export function fetchRunApiAutoRunPlan(id: number, data?: ApiAutoRunPlanRunPayload) {
  return request({ 
    data: data ?? {}, 
    method: 'post', 
    url: `${API_PATH}/run/${id}` 
  })
}

/** 计划执行记录列表 */
export function fetchListApiAutoPlanExecution(projectId: number, planId?: number) {
  return request({
    method: 'get',
    params: { project_id: projectId, ...(planId != null ? { plan_id: planId } : {}) },
    url: `${API_PATH}/execution/list`,
  })
}

/** 计划执行进度 */
export function fetchApiAutoPlanExecutionProgress(executionId: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/execution/progress/${executionId}` 
  })
}

/** 计划执行详情 */
export function fetchDetailApiAutoPlanExecution(executionId: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/execution/detail/${executionId}` 
  })
}

const ApiAutoRunPlanAPI = {
  listRunPlan: fetchListApiAutoRunPlan,
  detailRunPlan: fetchDetailApiAutoRunPlan,
  createRunPlan: fetchCreateApiAutoRunPlan,
  updateRunPlan: fetchUpdateApiAutoRunPlan,
  deleteRunPlan: fetchDeleteApiAutoRunPlan,
  runPlan: fetchRunApiAutoRunPlan,
  planExecutionList: fetchListApiAutoPlanExecution,
  planExecutionProgress: fetchApiAutoPlanExecutionProgress,
  planExecutionDetail: fetchDetailApiAutoPlanExecution,
}

export default ApiAutoRunPlanAPI

export const listApiAutoRunPlanApi = fetchListApiAutoRunPlan
export const detailApiAutoRunPlanApi = fetchDetailApiAutoRunPlan
export const createApiAutoRunPlanApi = fetchCreateApiAutoRunPlan
export const updateApiAutoRunPlanApi = fetchUpdateApiAutoRunPlan
export const deleteApiAutoRunPlanApi = fetchDeleteApiAutoRunPlan
export const runApiAutoRunPlanApi = fetchRunApiAutoRunPlan
