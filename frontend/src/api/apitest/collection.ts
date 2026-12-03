import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { API_AUTOMATION_BASE } from './constants'
import type { ApiAutoCollectionRunPayload } from './types'

const API_PATH = `${API_AUTOMATION_BASE}/collection`
const crud = createFlatCrudMethods(API_PATH)

/** 接口集合列表 */
export function fetchListApiAutoCollection(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 接口集合详情 */
export function fetchDetailApiAutoCollection(id: number) {
  return crud.detail(id)
}

/** 创建接口集合 */
export function fetchCreateApiAutoCollection(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新接口集合 */
export function fetchUpdateApiAutoCollection(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除接口集合 */
export function fetchDeleteApiAutoCollection(ids: number[]) {
  return crud.delete(ids)
}

/** 运行接口集合 */
export function fetchRunApiAutoCollection(id: number, data: ApiAutoCollectionRunPayload) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/run/${id}` 
  })
}

const ApiAutoCollectionAPI = {
  listCollection: fetchListApiAutoCollection,
  detailCollection: fetchDetailApiAutoCollection,
  createCollection: fetchCreateApiAutoCollection,
  updateCollection: fetchUpdateApiAutoCollection,
  deleteCollection: fetchDeleteApiAutoCollection,
  runCollection: fetchRunApiAutoCollection,
}

export default ApiAutoCollectionAPI

export const listApiAutoCollectionApi = fetchListApiAutoCollection
export const detailApiAutoCollectionApi = fetchDetailApiAutoCollection
export const createApiAutoCollectionApi = fetchCreateApiAutoCollection
export const updateApiAutoCollectionApi = fetchUpdateApiAutoCollection
export const deleteApiAutoCollectionApi = fetchDeleteApiAutoCollection
export const runApiAutoCollectionApi = fetchRunApiAutoCollection
