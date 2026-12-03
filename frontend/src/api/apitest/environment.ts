import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/environment`
const crud = createFlatCrudMethods(API_PATH)

/** 接口环境列表 */
export function fetchListApiAutoEnvironment(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 接口环境详情 */
export function fetchDetailApiAutoEnvironment(id: number) {
  return crud.detail(id)
}

/** 创建接口环境 */
export function fetchCreateApiAutoEnvironment(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新接口环境 */
export function fetchUpdateApiAutoEnvironment(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除接口环境 */
export function fetchDeleteApiAutoEnvironment(ids: number[]) {
  return crud.delete(ids)
}

const ApiAutoEnvironmentAPI = {
  listEnvironment: fetchListApiAutoEnvironment,
  detailEnvironment: fetchDetailApiAutoEnvironment,
  createEnvironment: fetchCreateApiAutoEnvironment,
  updateEnvironment: fetchUpdateApiAutoEnvironment,
  deleteEnvironment: fetchDeleteApiAutoEnvironment,
}

export default ApiAutoEnvironmentAPI

export const listApiAutoEnvironmentApi = fetchListApiAutoEnvironment
export const detailApiAutoEnvironmentApi = fetchDetailApiAutoEnvironment
export const createApiAutoEnvironmentApi = fetchCreateApiAutoEnvironment
export const updateApiAutoEnvironmentApi = fetchUpdateApiAutoEnvironment
export const deleteApiAutoEnvironmentApi = fetchDeleteApiAutoEnvironment
