import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'
import type { ApiAutoMockSyncPayload } from './types'

const API_PATH = `${API_AUTOMATION_BASE}/mock_gateway`

/** Mock 规则列表 */
export function fetchListApiAutoMockRules(params: { project_id: number; collection_id?: number }) {
  return request({ 
    method: 'get', 
    params, 
    url: `${API_PATH}/rule/list` 
  })
}

/** 同步 Mock 规则 */
export function fetchSyncApiAutoMockRules(projectId: number, data: ApiAutoMockSyncPayload) {
  return request({ 
    data, 
    method: 'post', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/rule/sync` 
  })
}

/** 预览 Mock URL */
export function fetchPreviewApiAutoMockUrl(projectId: number, collectionId: number) {
  return request({
    method: 'get',
    params: { collection_id: collectionId, project_id: projectId },
    url: `${API_PATH}/preview`,
  })
}

const ApiAutoMockAPI = {
  listMockRules: fetchListApiAutoMockRules,
  syncMockRules: fetchSyncApiAutoMockRules,
  previewMockUrl: fetchPreviewApiAutoMockUrl,
}

export default ApiAutoMockAPI

export const listApiAutoMockRulesApi = fetchListApiAutoMockRules
export const syncApiAutoMockRulesApi = fetchSyncApiAutoMockRules
export const previewApiAutoMockUrlApi = fetchPreviewApiAutoMockUrl
