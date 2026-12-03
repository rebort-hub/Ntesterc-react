import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/dashboard`

/** 看板概览 */
export function fetchGetApiAutoDashboardOverview(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/overview` 
  })
}

const ApiAutoDashboardAPI = {
  overview: fetchGetApiAutoDashboardOverview,
}

export default ApiAutoDashboardAPI

export const getApiAutoDashboardOverviewApi = fetchGetApiAutoDashboardOverview
