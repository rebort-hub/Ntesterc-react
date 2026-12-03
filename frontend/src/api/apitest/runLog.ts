import { createFlatCrudMethods } from '@/api/shared/crudApi'
import type { ApiAutoRunLogListQuery } from './types'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/run-log`
const crud = createFlatCrudMethods(API_PATH)

/** 运行日志列表 */
export function fetchListApiAutoRunLog(query: ApiAutoRunLogListQuery) {
  return crud.list(query)
}

/** 运行日志详情 */
export function fetchDetailApiAutoRunLog(id: number) {
  return crud.detail(id)
}

/** 创建运行日志 */
export function fetchCreateApiAutoRunLog(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新运行日志 */
export function fetchUpdateApiAutoRunLog(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除运行日志 */
export function fetchDeleteApiAutoRunLog(ids: number[]) {
  return crud.delete(ids)
}

const ApiAutoRunLogAPI = {
  listRunLog: fetchListApiAutoRunLog,
  detailRunLog: fetchDetailApiAutoRunLog,
  createRunLog: fetchCreateApiAutoRunLog,
  updateRunLog: fetchUpdateApiAutoRunLog,
  deleteRunLog: fetchDeleteApiAutoRunLog,
}

export default ApiAutoRunLogAPI

export const listApiAutoRunLogApi = fetchListApiAutoRunLog
export const detailApiAutoRunLogApi = fetchDetailApiAutoRunLog
