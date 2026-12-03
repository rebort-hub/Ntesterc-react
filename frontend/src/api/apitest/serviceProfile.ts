import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'
import type { ApiAutoServiceProfilePayload } from './types'

const API_PATH = `${API_AUTOMATION_BASE}/service-profile`

/** 服务配置列表 */
export function fetchListApiAutoServiceProfile(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/list` 
  })
}

/** 服务配置详情 */
export function fetchDetailApiAutoServiceProfile(id: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/detail/${id}` 
  })
}

/** 创建服务配置 */
export function fetchCreateApiAutoServiceProfile(data: ApiAutoServiceProfilePayload) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/create` 
  })
}

/** 更新服务配置 */
export function fetchUpdateApiAutoServiceProfile(id: number, data: ApiAutoServiceProfilePayload) {
  return request({ 
    data, 
    method: 'put', 
    url: `${API_PATH}/update/${id}` 
  })
}

/** 删除服务配置 */
export function fetchDeleteApiAutoServiceProfile(ids: number[]) {
  return request({ 
    data: ids, 
    method: 'delete', 
    url: `${API_PATH}/delete` 
  })
}

/** 测试服务配置 */
export function fetchTestApiAutoServiceProfile(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/test/${id}` 
  })
}

const ApiAutoServiceProfileAPI = {
  listServiceProfile: fetchListApiAutoServiceProfile,
  detailServiceProfile: fetchDetailApiAutoServiceProfile,
  createServiceProfile: fetchCreateApiAutoServiceProfile,
  updateServiceProfile: fetchUpdateApiAutoServiceProfile,
  deleteServiceProfile: fetchDeleteApiAutoServiceProfile,
  testServiceProfile: fetchTestApiAutoServiceProfile,
}

export default ApiAutoServiceProfileAPI

export const listApiAutoServiceProfileApi = fetchListApiAutoServiceProfile
export const detailApiAutoServiceProfileApi = fetchDetailApiAutoServiceProfile
export const createApiAutoServiceProfileApi = fetchCreateApiAutoServiceProfile
export const updateApiAutoServiceProfileApi = fetchUpdateApiAutoServiceProfile
export const deleteApiAutoServiceProfileApi = fetchDeleteApiAutoServiceProfile
export const testApiAutoServiceProfileApi = fetchTestApiAutoServiceProfile
