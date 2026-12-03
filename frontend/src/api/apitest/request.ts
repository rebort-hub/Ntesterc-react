import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { API_AUTOMATION_BASE } from './constants'
import type { ApiAutoRequestRunPayload } from './types'

const API_PATH = `${API_AUTOMATION_BASE}/request`
const crud = createFlatCrudMethods(API_PATH)

/** 接口请求列表 */
export function fetchListApiAutoRequest(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 接口请求详情 */
export function fetchDetailApiAutoRequest(id: number) {
  return crud.detail(id)
}

/** 创建接口请求 */
export function fetchCreateApiAutoRequest(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新接口请求 */
export function fetchUpdateApiAutoRequest(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除接口请求 */
export function fetchDeleteApiAutoRequest(ids: number[]) {
  return crud.delete(ids)
}

/** 运行接口请求 */
export function fetchRunApiAutoRequest(id: number, data: ApiAutoRequestRunPayload) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/run/${id}` 
  })
}

/** 接口请求版本列表 */
export function fetchListApiAutoRequestVersion(requestId: number) {
  return request({ 
    method: 'get', 
    params: { request_id: requestId }, 
    url: `${API_PATH}/version/list` 
  })
}

/** 接口请求版本详情 */
export function fetchDetailApiAutoRequestVersion(versionId: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/version/detail/${versionId}` 
  })
}

/** 标记接口请求版本 */
export function fetchTagApiAutoRequestVersion(versionId: number, data: { tag: string }) {
  return request({ 
    data, 
    method: 'put', 
    url: `${API_PATH}/version/tag/${versionId}` 
  })
}

/** 对比接口请求版本 */
export function fetchCompareApiAutoRequestVersion(leftId: number, rightId: number) {
  return request({ 
    method: 'get', 
    params: { left_id: leftId, right_id: rightId }, 
    url: `${API_PATH}/version/compare` 
  })
}

const ApiAutoRequestAPI = {
  listRequest: fetchListApiAutoRequest,
  detailRequest: fetchDetailApiAutoRequest,
  createRequest: fetchCreateApiAutoRequest,
  updateRequest: fetchUpdateApiAutoRequest,
  deleteRequest: fetchDeleteApiAutoRequest,
  runRequest: fetchRunApiAutoRequest,
  listRequestVersion: fetchListApiAutoRequestVersion,
  detailRequestVersion: fetchDetailApiAutoRequestVersion,
  tagRequestVersion: fetchTagApiAutoRequestVersion,
  compareRequestVersion: fetchCompareApiAutoRequestVersion,
}

export default ApiAutoRequestAPI

export const listApiAutoRequestApi = fetchListApiAutoRequest
export const detailApiAutoRequestApi = fetchDetailApiAutoRequest
export const createApiAutoRequestApi = fetchCreateApiAutoRequest
export const updateApiAutoRequestApi = fetchUpdateApiAutoRequest
export const deleteApiAutoRequestApi = fetchDeleteApiAutoRequest
export const runApiAutoRequestApi = fetchRunApiAutoRequest
