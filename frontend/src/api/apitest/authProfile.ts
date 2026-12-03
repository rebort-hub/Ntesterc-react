import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/auth-profile`
const crud = createFlatCrudMethods(API_PATH)

/** 鉴权配置列表 */
export function fetchListApiAutoAuthProfile(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 鉴权配置详情 */
export function fetchDetailApiAutoAuthProfile(id: number) {
  return crud.detail(id)
}

/** 创建鉴权配置 */
export function fetchCreateApiAutoAuthProfile(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新鉴权配置 */
export function fetchUpdateApiAutoAuthProfile(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除鉴权配置 */
export function fetchDeleteApiAutoAuthProfile(ids: number[]) {
  return crud.delete(ids)
}

/** 鉴权配置关联请求 */
export function fetchApiAutoAuthProfileLinkedRequests(projectId: number, authProfileId: number) {
  return request({
    method: 'get',
    params: { auth_profile_id: authProfileId, project_id: projectId },
    url: `${API_PATH}/linked-requests`,
  })
}

/** 鉴权配置使用记录 */
export function fetchApiAutoAuthProfileUsageRecords(projectId: number, authProfileId: number) {
  return request({
    method: 'get',
    params: { auth_profile_id: authProfileId, project_id: projectId },
    url: `${API_PATH}/usage-records`,
  })
}

/** 鉴权配置操作日志 */
export function fetchApiAutoAuthProfileOperationLogs(projectId: number, authProfileId: number) {
  return request({
    method: 'get',
    params: { auth_profile_id: authProfileId, project_id: projectId },
    url: `${API_PATH}/operation-logs`,
  })
}

const ApiAutoAuthProfileAPI = {
  listAuthProfile: fetchListApiAutoAuthProfile,
  detailAuthProfile: fetchDetailApiAutoAuthProfile,
  createAuthProfile: fetchCreateApiAutoAuthProfile,
  updateAuthProfile: fetchUpdateApiAutoAuthProfile,
  deleteAuthProfile: fetchDeleteApiAutoAuthProfile,
  linkedRequests: fetchApiAutoAuthProfileLinkedRequests,
  usageRecords: fetchApiAutoAuthProfileUsageRecords,
  operationLogs: fetchApiAutoAuthProfileOperationLogs,
}

export default ApiAutoAuthProfileAPI

export const listApiAutoAuthProfileApi = fetchListApiAutoAuthProfile
export const detailApiAutoAuthProfileApi = fetchDetailApiAutoAuthProfile
export const createApiAutoAuthProfileApi = fetchCreateApiAutoAuthProfile
export const updateApiAutoAuthProfileApi = fetchUpdateApiAutoAuthProfile
export const deleteApiAutoAuthProfileApi = fetchDeleteApiAutoAuthProfile
