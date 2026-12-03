import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/portal-coverage`
const crud = createFlatCrudMethods(API_PATH)

/** 门户覆盖率列表 */
export function fetchListApiAutoPortalCoverage(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 门户覆盖率详情 */
export function fetchDetailApiAutoPortalCoverage(id: number) {
  return crud.detail(id)
}

/** 创建门户覆盖率 */
export function fetchCreateApiAutoPortalCoverage(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新门户覆盖率 */
export function fetchUpdateApiAutoPortalCoverage(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除门户覆盖率 */
export function fetchDeleteApiAutoPortalCoverage(ids: number[]) {
  return crud.delete(ids)
}

/** 同步门户覆盖率 */
export function fetchSyncApiAutoPortalCoverage(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/sync/${id}` 
  })
}

const ApiAutoPortalCoverageAPI = {
  listPortalCoverage: fetchListApiAutoPortalCoverage,
  detailPortalCoverage: fetchDetailApiAutoPortalCoverage,
  createPortalCoverage: fetchCreateApiAutoPortalCoverage,
  updatePortalCoverage: fetchUpdateApiAutoPortalCoverage,
  deletePortalCoverage: fetchDeleteApiAutoPortalCoverage,
  syncPortalCoverage: fetchSyncApiAutoPortalCoverage,
}

export default ApiAutoPortalCoverageAPI

export const listApiAutoPortalCoverageApi = fetchListApiAutoPortalCoverage
export const detailApiAutoPortalCoverageApi = fetchDetailApiAutoPortalCoverage
export const createApiAutoPortalCoverageApi = fetchCreateApiAutoPortalCoverage
export const updateApiAutoPortalCoverageApi = fetchUpdateApiAutoPortalCoverage
export const deleteApiAutoPortalCoverageApi = fetchDeleteApiAutoPortalCoverage
export const syncApiAutoPortalCoverageApi = fetchSyncApiAutoPortalCoverage
