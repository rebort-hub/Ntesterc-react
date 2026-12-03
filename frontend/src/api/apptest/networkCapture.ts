import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { APP_AUTOMATION_BASE } from './constants'

const API_PATH = `${APP_AUTOMATION_BASE}/network-capture`
const crud = createFlatCrudMethods(API_PATH)

/** 网络抓包会话列表 */
export function fetchListAppNetworkCaptureSession(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 网络抓包会话详情 */
export function fetchDetailAppNetworkCaptureSession(id: number) {
  return crud.detail(id)
}

/** 创建网络抓包会话 */
export function fetchCreateAppNetworkCaptureSession(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新网络抓包会话 */
export function fetchUpdateAppNetworkCaptureSession(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除网络抓包会话 */
export function fetchDeleteAppNetworkCaptureSession(ids: number[]) {
  return crud.delete(ids)
}

/** 启动网络抓包 */
export function fetchStartAppNetworkCaptureSession(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/start/${id}` 
  })
}

/** 停止网络抓包 */
export function fetchStopAppNetworkCaptureSession(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/stop/${id}` 
  })
}

const AppAutoNetworkCaptureAPI = {
  listSession: fetchListAppNetworkCaptureSession,
  detailSession: fetchDetailAppNetworkCaptureSession,
  createSession: fetchCreateAppNetworkCaptureSession,
  updateSession: fetchUpdateAppNetworkCaptureSession,
  deleteSession: fetchDeleteAppNetworkCaptureSession,
  start: fetchStartAppNetworkCaptureSession,
  stop: fetchStopAppNetworkCaptureSession,
}

export default AppAutoNetworkCaptureAPI

export const listAppNetworkCaptureSessionApi = fetchListAppNetworkCaptureSession
export const detailAppNetworkCaptureSessionApi = fetchDetailAppNetworkCaptureSession
export const createAppNetworkCaptureSessionApi = fetchCreateAppNetworkCaptureSession
export const updateAppNetworkCaptureSessionApi = fetchUpdateAppNetworkCaptureSession
export const deleteAppNetworkCaptureSessionApi = fetchDeleteAppNetworkCaptureSession
export const startAppNetworkCaptureSessionApi = fetchStartAppNetworkCaptureSession
export const stopAppNetworkCaptureSessionApi = fetchStopAppNetworkCaptureSession
