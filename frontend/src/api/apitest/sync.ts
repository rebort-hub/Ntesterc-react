import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'
import type {
  ApiAutoSyncOpenApiImportPayload,
  ApiAutoSyncPushPayload,
  ApiAutoSyncTargetPayload,
} from './types'

const API_PATH = `${API_AUTOMATION_BASE}/sync`

/** 同步目标列表 */
export function fetchListApiAutoSyncTarget(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/target/list` 
  })
}

/** 创建同步目标 */
export function fetchCreateApiAutoSyncTarget(data: ApiAutoSyncTargetPayload) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/target/create` 
  })
}

/** 更新同步目标 */
export function fetchUpdateApiAutoSyncTarget(id: number, data: ApiAutoSyncTargetPayload) {
  return request({ 
    data, 
    method: 'put', 
    url: `${API_PATH}/target/update/${id}` 
  })
}

/** 删除同步目标 */
export function fetchDeleteApiAutoSyncTarget(ids: number[]) {
  return request({ 
    data: ids, 
    method: 'delete', 
    url: `${API_PATH}/target/delete` 
  })
}

/** 推送同步 */
export function fetchPushApiAutoSync(projectId: number, data: ApiAutoSyncPushPayload) {
  return request({ 
    data, 
    method: 'post', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/push` 
  })
}

/** 导入 OpenAPI 同步 */
export function fetchImportOpenapiApiAutoSync(projectId: number, data: ApiAutoSyncOpenApiImportPayload) {
  return request({ 
    data, 
    method: 'post', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/import-openapi` 
  })
}

/** 同步记录列表 */
export function fetchListApiAutoSyncRecord(projectId: number, limit = 50) {
  return request({ 
    method: 'get', 
    params: { limit, project_id: projectId }, 
    url: `${API_PATH}/record/list` 
  })
}

const ApiAutoSyncAPI = {
  listSyncTarget: fetchListApiAutoSyncTarget,
  createSyncTarget: fetchCreateApiAutoSyncTarget,
  updateSyncTarget: fetchUpdateApiAutoSyncTarget,
  deleteSyncTarget: fetchDeleteApiAutoSyncTarget,
  pushSync: fetchPushApiAutoSync,
  importOpenapiSync: fetchImportOpenapiApiAutoSync,
  listSyncRecord: fetchListApiAutoSyncRecord,
}

export default ApiAutoSyncAPI

export const listApiAutoSyncTargetApi = fetchListApiAutoSyncTarget
export const createApiAutoSyncTargetApi = fetchCreateApiAutoSyncTarget
export const updateApiAutoSyncTargetApi = fetchUpdateApiAutoSyncTarget
export const deleteApiAutoSyncTargetApi = fetchDeleteApiAutoSyncTarget
export const listApiAutoSyncRecordApi = fetchListApiAutoSyncRecord
