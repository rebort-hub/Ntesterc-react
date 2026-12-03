import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { APP_AUTOMATION_BASE } from './constants'

const API_PATH = `${APP_AUTOMATION_BASE}/performance`
const crud = createFlatCrudMethods(API_PATH)

/** 性能测试会话列表 */
export function fetchListAppPerformanceSession(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 性能测试会话详情 */
export function fetchDetailAppPerformanceSession(id: number) {
  return crud.detail(id)
}

/** 创建性能测试会话 */
export function fetchCreateAppPerformanceSession(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新性能测试会话 */
export function fetchUpdateAppPerformanceSession(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除性能测试会话 */
export function fetchDeleteAppPerformanceSession(ids: number[]) {
  return crud.delete(ids)
}

/** 启动性能测试 */
export function fetchStartAppPerformanceSession(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/start/${id}` 
  })
}

/** 性能采样 */
export function fetchSampleAppPerformanceSession(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/sample/${id}` 
  })
}

/** 停止性能测试 */
export function fetchStopAppPerformanceSession(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/stop/${id}` 
  })
}

const AppAutoPerformanceAPI = {
  listSession: fetchListAppPerformanceSession,
  detailSession: fetchDetailAppPerformanceSession,
  createSession: fetchCreateAppPerformanceSession,
  updateSession: fetchUpdateAppPerformanceSession,
  deleteSession: fetchDeleteAppPerformanceSession,
  start: fetchStartAppPerformanceSession,
  sample: fetchSampleAppPerformanceSession,
  stop: fetchStopAppPerformanceSession,
}

export default AppAutoPerformanceAPI

export const listAppPerformanceSessionApi = fetchListAppPerformanceSession
export const detailAppPerformanceSessionApi = fetchDetailAppPerformanceSession
export const createAppPerformanceSessionApi = fetchCreateAppPerformanceSession
export const updateAppPerformanceSessionApi = fetchUpdateAppPerformanceSession
export const deleteAppPerformanceSessionApi = fetchDeleteAppPerformanceSession
export const startAppPerformanceSessionApi = fetchStartAppPerformanceSession
export const sampleAppPerformanceSessionApi = fetchSampleAppPerformanceSession
export const stopAppPerformanceSessionApi = fetchStopAppPerformanceSession
