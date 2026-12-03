import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'
import type { ApiAutoExtensionActionPayload } from './types'

const API_PATH = `${API_AUTOMATION_BASE}/extension-action`

/** 扩展动作列表 */
export function fetchListApiAutoExtensionAction(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/list` 
  })
}

/** 扩展动作详情 */
export function fetchDetailApiAutoExtensionAction(id: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/detail/${id}` 
  })
}

/** 创建扩展动作 */
export function fetchCreateApiAutoExtensionAction(data: ApiAutoExtensionActionPayload) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/create` 
  })
}

/** 更新扩展动作 */
export function fetchUpdateApiAutoExtensionAction(id: number, data: ApiAutoExtensionActionPayload) {
  return request({ 
    data, 
    method: 'put', 
    url: `${API_PATH}/update/${id}` 
  })
}

/** 删除扩展动作 */
export function fetchDeleteApiAutoExtensionAction(ids: number[]) {
  return request({ 
    data: ids, 
    method: 'delete', 
    url: `${API_PATH}/delete` 
  })
}

const ApiAutoExtensionActionAPI = {
  listExtensionAction: fetchListApiAutoExtensionAction,
  detailExtensionAction: fetchDetailApiAutoExtensionAction,
  createExtensionAction: fetchCreateApiAutoExtensionAction,
  updateExtensionAction: fetchUpdateApiAutoExtensionAction,
  deleteExtensionAction: fetchDeleteApiAutoExtensionAction,
}

export default ApiAutoExtensionActionAPI

export const listApiAutoExtensionActionApi = fetchListApiAutoExtensionAction
export const detailApiAutoExtensionActionApi = fetchDetailApiAutoExtensionAction
export const createApiAutoExtensionActionApi = fetchCreateApiAutoExtensionAction
export const updateApiAutoExtensionActionApi = fetchUpdateApiAutoExtensionAction
export const deleteApiAutoExtensionActionApi = fetchDeleteApiAutoExtensionAction
