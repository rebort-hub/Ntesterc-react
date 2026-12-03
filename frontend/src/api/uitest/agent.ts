import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import type { UiAgentPairTokenResult } from './types'
import { UI_AUTOMATION_BASE } from './constants'

const API_PATH = `${UI_AUTOMATION_BASE}/agent`
const crud = createFlatCrudMethods(API_PATH)

/** UI 自动化 Agent 列表 */
export function fetchListUiAgent(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** UI 自动化 Agent 详情 */
export function fetchDetailUiAgent(id: number) {
  return crud.detail(id)
}

/** 创建 UI 自动化 Agent */
export function fetchCreateUiAgent(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 UI 自动化 Agent */
export function fetchUpdateUiAgent(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 UI 自动化 Agent */
export function fetchDeleteUiAgent(ids: number[]) {
  return crud.delete(ids)
}

/** 生成 Agent 配对令牌 */
export function fetchUiAgentPairToken(body?: { projectId?: number | null; ttlSeconds?: number }) {
  return request<UiAgentPairTokenResult>({
    method: 'post',
    url: `${API_PATH}/pair-token`,
    data: {
      projectId: body?.projectId ?? null,
      ttlSeconds: body?.ttlSeconds ?? 900,
    },
  })
}

/** 清理离线 Agent 实例 */
export function fetchSweepStaleUiAgents() {
  return request<{ offlineCount: number }>({
    method: 'post',
    url: `${API_PATH}/sweep-stale`,
    data: {},
  })
}

const UiAutoAgentAPI = {
  listAgent: fetchListUiAgent,
  detailAgent: fetchDetailUiAgent,
  createAgent: fetchCreateUiAgent,
  updateAgent: fetchUpdateUiAgent,
  deleteAgent: fetchDeleteUiAgent,
  pairToken: fetchUiAgentPairToken,
  sweepStale: fetchSweepStaleUiAgents,
}

export default UiAutoAgentAPI

export const listUiAgentApi = fetchListUiAgent
export const detailUiAgentApi = fetchDetailUiAgent
export const createUiAgentApi = fetchCreateUiAgent
export const updateUiAgentApi = fetchUpdateUiAgent
export const deleteUiAgentApi = fetchDeleteUiAgent
export const uiAgentPairTokenApi = fetchUiAgentPairToken
