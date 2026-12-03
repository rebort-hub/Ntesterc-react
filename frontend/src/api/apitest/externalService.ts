import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/external-service`
const crud = createFlatCrudMethods(API_PATH)

/** 外部服务列表 */
export function fetchListApiAutoExternalService(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 外部服务详情 */
export function fetchDetailApiAutoExternalService(id: number) {
  return crud.detail(id)
}

/** 创建外部服务 */
export function fetchCreateApiAutoExternalService(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新外部服务 */
export function fetchUpdateApiAutoExternalService(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除外部服务 */
export function fetchDeleteApiAutoExternalService(ids: number[]) {
  return crud.delete(ids)
}

const ApiAutoExternalServiceAPI = {
  listExternalService: fetchListApiAutoExternalService,
  detailExternalService: fetchDetailApiAutoExternalService,
  createExternalService: fetchCreateApiAutoExternalService,
  updateExternalService: fetchUpdateApiAutoExternalService,
  deleteExternalService: fetchDeleteApiAutoExternalService,
}

export default ApiAutoExternalServiceAPI

export const listApiAutoExternalServiceApi = fetchListApiAutoExternalService
export const detailApiAutoExternalServiceApi = fetchDetailApiAutoExternalService
export const createApiAutoExternalServiceApi = fetchCreateApiAutoExternalService
export const updateApiAutoExternalServiceApi = fetchUpdateApiAutoExternalService
export const deleteApiAutoExternalServiceApi = fetchDeleteApiAutoExternalService
