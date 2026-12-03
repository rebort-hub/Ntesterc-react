import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/enc-debug`
const crud = createFlatCrudMethods(API_PATH)

/** 加解密调试列表 */
export function fetchListApiAutoEncDebug(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 加解密调试详情 */
export function fetchDetailApiAutoEncDebug(id: number) {
  return crud.detail(id)
}

/** 创建加解密调试 */
export function fetchCreateApiAutoEncDebug(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新加解密调试 */
export function fetchUpdateApiAutoEncDebug(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除加解密调试 */
export function fetchDeleteApiAutoEncDebug(ids: number[]) {
  return crud.delete(ids)
}

const ApiAutoEncDebugAPI = {
  listEncDebug: fetchListApiAutoEncDebug,
  detailEncDebug: fetchDetailApiAutoEncDebug,
  createEncDebug: fetchCreateApiAutoEncDebug,
  updateEncDebug: fetchUpdateApiAutoEncDebug,
  deleteEncDebug: fetchDeleteApiAutoEncDebug,
}

export default ApiAutoEncDebugAPI

export const listApiAutoEncDebugApi = fetchListApiAutoEncDebug
export const detailApiAutoEncDebugApi = fetchDetailApiAutoEncDebug
export const createApiAutoEncDebugApi = fetchCreateApiAutoEncDebug
export const updateApiAutoEncDebugApi = fetchUpdateApiAutoEncDebug
export const deleteApiAutoEncDebugApi = fetchDeleteApiAutoEncDebug
