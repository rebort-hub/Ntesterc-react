import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'
import type { ApiAutoStressRunPayload } from './types'

const API_PATH = `${API_AUTOMATION_BASE}/stress`

/** 执行压测 */
export function fetchRunApiAutoStress(projectId: number, requestId: number, data: ApiAutoStressRunPayload) {
  return request({ 
    data, 
    method: 'post', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/run/${requestId}` 
  })
}

/** 压测任务列表 */
export function fetchListApiAutoStressJobs(projectId: number, limit = 50) {
  return request({ 
    method: 'get', 
    params: { limit, project_id: projectId }, 
    url: `${API_PATH}/job/list` 
  })
}

/** 压测任务详情 */
export function fetchDetailApiAutoStressJob(jobId: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/job/detail/${jobId}` 
  })
}

const ApiAutoStressAPI = {
  runStress: fetchRunApiAutoStress,
  listStressJobs: fetchListApiAutoStressJobs,
  detailStressJob: fetchDetailApiAutoStressJob,
}

export default ApiAutoStressAPI

export const runApiAutoStressApi = fetchRunApiAutoStress
export const listApiAutoStressJobsApi = fetchListApiAutoStressJobs
export const detailApiAutoStressJobApi = fetchDetailApiAutoStressJob
