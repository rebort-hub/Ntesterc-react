import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'
import type { ApiAutoCaptureImportPayload, ApiAutoCaptureSessionPayload } from './types'

const API_PATH = `${API_AUTOMATION_BASE}/capture`

/** 创建抓包会话 */
export function fetchCreateApiAutoCaptureSession(data: ApiAutoCaptureSessionPayload) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/session/create` 
  })
}

/** 抓包会话列表 */
export function fetchListApiAutoCaptureSessions(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/session/list` 
  })
}

/** 抓包条目列表 */
export function fetchListApiAutoCaptureEntries(sessionKey: string) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/session/${sessionKey}/entries` 
  })
}

/** 关闭抓包会话 */
export function fetchCloseApiAutoCaptureSession(sessionKey: string) {
  return request({ 
    data: {}, method: 'post', 
    url: `${API_PATH}/session/${sessionKey}/close` 
  })
}

/** 导入抓包条目 */
export function fetchImportApiAutoCaptureEntries(sessionKey: string, data: ApiAutoCaptureImportPayload) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/session/${sessionKey}/import` 
  })
}

const ApiAutoCaptureAPI = {
  createCaptureSession: fetchCreateApiAutoCaptureSession,
  listCaptureSessions: fetchListApiAutoCaptureSessions,
  listCaptureEntries: fetchListApiAutoCaptureEntries,
  closeCaptureSession: fetchCloseApiAutoCaptureSession,
  importCaptureEntries: fetchImportApiAutoCaptureEntries,
}

export default ApiAutoCaptureAPI

export const createApiAutoCaptureSessionApi = fetchCreateApiAutoCaptureSession
export const listApiAutoCaptureSessionsApi = fetchListApiAutoCaptureSessions
export const listApiAutoCaptureEntriesApi = fetchListApiAutoCaptureEntries
export const closeApiAutoCaptureSessionApi = fetchCloseApiAutoCaptureSession
export const importApiAutoCaptureEntriesApi = fetchImportApiAutoCaptureEntries
