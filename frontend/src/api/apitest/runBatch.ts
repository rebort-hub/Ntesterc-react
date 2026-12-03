import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'
import type {
  ApiAutoRunBatchPayload,
  ApiAutoRunBatchRunPayload,
} from './types'

const API_PATH = `${API_AUTOMATION_BASE}/run_batch`

/** 批量运行列表 */
export function fetchListApiAutoRunBatch(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/list` 
  })
}

/** 批量运行详情 */
export function fetchDetailApiAutoRunBatch(id: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/detail/${id}` 
  })
}

/** 创建批量运行 */
export function fetchCreateApiAutoRunBatch(data: ApiAutoRunBatchPayload) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/create` 
  })
}

/** 更新批量运行 */
export function fetchUpdateApiAutoRunBatch(id: number, data: ApiAutoRunBatchPayload) {
  return request({ 
    data, 
    method: 'put', 
    url: `${API_PATH}/update/${id}` 
  })
}

/** 删除批量运行 */
export function fetchDeleteApiAutoRunBatch(ids: number[]) {
  return request({ 
    data: ids, 
    method: 'delete', 
    url: `${API_PATH}/delete` 
  })
}

/** 执行批量运行 */
export function fetchRunApiAutoRunBatch(id: number, data?: ApiAutoRunBatchRunPayload) {
  return request({ 
    data: data ?? {}, 
    method: 'post', 
    url: `${API_PATH}/run/${id}` 
  })
}

/** 取消批量执行 */
export function fetchCancelApiAutoBatchExecution(executionId: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/execution/cancel/${executionId}` 
  })
}

/** 批量执行记录列表 */
export function fetchListApiAutoBatchExecution(projectId: number, batchId?: number) {
  return request({
    method: 'get',
    params: { project_id: projectId, ...(batchId != null ? { batch_id: batchId } : {}) },
    url: `${API_PATH}/execution/list`,
  })
}

/** 批量执行进度 */
export function fetchApiAutoBatchExecutionProgress(executionId: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/execution/progress/${executionId}` 
  })
}

/** 批量执行详情 */
export function fetchDetailApiAutoBatchExecution(executionId: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/execution/detail/${executionId}` 
  })
}

const ApiAutoRunBatchAPI = {
  listRunBatch: fetchListApiAutoRunBatch,
  detailRunBatch: fetchDetailApiAutoRunBatch,
  createRunBatch: fetchCreateApiAutoRunBatch,
  updateRunBatch: fetchUpdateApiAutoRunBatch,
  deleteRunBatch: fetchDeleteApiAutoRunBatch,
  runBatch: fetchRunApiAutoRunBatch,
  cancelBatchExecution: fetchCancelApiAutoBatchExecution,
  batchExecutionList: fetchListApiAutoBatchExecution,
  batchExecutionProgress: fetchApiAutoBatchExecutionProgress,
  batchExecutionDetail: fetchDetailApiAutoBatchExecution,
}

export default ApiAutoRunBatchAPI

export const listApiAutoRunBatchApi = fetchListApiAutoRunBatch
export const detailApiAutoRunBatchApi = fetchDetailApiAutoRunBatch
export const createApiAutoRunBatchApi = fetchCreateApiAutoRunBatch
export const updateApiAutoRunBatchApi = fetchUpdateApiAutoRunBatch
export const deleteApiAutoRunBatchApi = fetchDeleteApiAutoRunBatch
export const runApiAutoRunBatchApi = fetchRunApiAutoRunBatch
