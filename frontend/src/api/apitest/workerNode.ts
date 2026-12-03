import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/worker-node`
const crud = createFlatCrudMethods(API_PATH)

/** Worker 节点列表 */
export function fetchListApiAutoWorkerNode(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 创建 Worker 节点 */
export function fetchCreateApiAutoWorkerNode(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 Worker 节点 */
export function fetchUpdateApiAutoWorkerNode(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 Worker 节点 */
export function fetchDeleteApiAutoWorkerNode(ids: number[]) {
  return crud.delete(ids)
}

/** Worker 节点心跳 */
export function fetchHeartbeatApiAutoWorkerNode(data: { project_id: number; node_token: string }) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/heartbeat` 
  })
}

const ApiAutoWorkerNodeAPI = {
  listWorkerNode: fetchListApiAutoWorkerNode,
  createWorkerNode: fetchCreateApiAutoWorkerNode,
  updateWorkerNode: fetchUpdateApiAutoWorkerNode,
  deleteWorkerNode: fetchDeleteApiAutoWorkerNode,
  heartbeatWorkerNode: fetchHeartbeatApiAutoWorkerNode,
}

export default ApiAutoWorkerNodeAPI

export const listApiAutoWorkerNodeApi = fetchListApiAutoWorkerNode
export const createApiAutoWorkerNodeApi = fetchCreateApiAutoWorkerNode
export const updateApiAutoWorkerNodeApi = fetchUpdateApiAutoWorkerNode
export const deleteApiAutoWorkerNodeApi = fetchDeleteApiAutoWorkerNode
export const heartbeatApiAutoWorkerNodeApi = fetchHeartbeatApiAutoWorkerNode
