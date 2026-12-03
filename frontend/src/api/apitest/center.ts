import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/center`

/** 中心摘要 */
export function fetchGetApiAutoCenterSummary(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/summary` 
  })
}

const ApiAutoCenterAPI = {
  summary: fetchGetApiAutoCenterSummary,
}

export default ApiAutoCenterAPI

export const getApiAutoCenterSummaryApi = fetchGetApiAutoCenterSummary
