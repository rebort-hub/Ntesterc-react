import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'
import type { ApiAutoPublishTransitionPayload } from './types'

const API_PATH = `${API_AUTOMATION_BASE}/governance`

/** 发布状态流转 */
export function fetchApiAutoPublishTransition(data: ApiAutoPublishTransitionPayload) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/publish-transition` 
  })
}

/** 查询发布状态 */
export function fetchApiAutoPublishStatus(resourceType: string, resourceId: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/publish-status/${resourceType}/${resourceId}` 
  })
}

const ApiAutoGovernanceAPI = {
  publishTransition: fetchApiAutoPublishTransition,
  publishStatus: fetchApiAutoPublishStatus,
}

export default ApiAutoGovernanceAPI

export const publishTransitionApiAutoGovernanceApi = fetchApiAutoPublishTransition
export const publishStatusApiAutoGovernanceApi = fetchApiAutoPublishStatus
