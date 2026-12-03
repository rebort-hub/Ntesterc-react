import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/run-coordinator`

/** 协调器状态 */
export function fetchApiAutoCoordinatorStatus(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/status` 
  })
}

/** 恢复僵死任务 */
export function fetchApiAutoCoordinatorRecoverStale(data: { project_id: number; stale_minutes?: number }) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/recover-stale` 
  })
}

/** 调度执行任务 */
export function fetchApiAutoCoordinatorDispatch(executionId: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/dispatch/${executionId}` 
  })
}

/** Worker 拉取任务 */
export function fetchApiAutoCoordinatorPullJob(projectId: number, nodeToken: string) {
  return request({
    data: null,
    headers: { 'X-Worker-Token': nodeToken },
    method: 'post',
    params: { project_id: projectId },
    url: `${API_PATH}/pull-job`,
  })
}

const ApiAutoRunCoordinatorAPI = {
  coordinatorStatus: fetchApiAutoCoordinatorStatus,
  coordinatorRecoverStale: fetchApiAutoCoordinatorRecoverStale,
  coordinatorDispatch: fetchApiAutoCoordinatorDispatch,
  coordinatorPullJob: fetchApiAutoCoordinatorPullJob,
}

export default ApiAutoRunCoordinatorAPI

export const coordinatorStatusApiAutoRunCoordinatorApi = fetchApiAutoCoordinatorStatus
export const coordinatorRecoverStaleApiAutoRunCoordinatorApi = fetchApiAutoCoordinatorRecoverStale
