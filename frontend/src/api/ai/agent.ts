import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'
import { MULTIPART_HEADER } from '@/api/shared/invoke'

type AgentSearchParams = Api.Common.CommonSearchParams & Record<string, unknown>

/** 智能体分页列表 */
export async function fetchGetAiAgentList(params?: AgentSearchParams) {
  const page = await request<BackendPageResult<Record<string, unknown>>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/ai/ai_agent/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 智能体详情 */
export function fetchGetAiAgentDetail(id: number) {
  return request<Record<string, unknown>>({ 
    method: 'get', 
    url: `/ai/ai_agent/detail/${id}` 
  })
}

/** 创建智能体 */
export function fetchCreateAiAgent(data: unknown) {
  return request({ 
    method: 'post', 
    url: '/ai/ai_agent/create', 
    data 
  })
}

/** 更新智能体 */
export function fetchUpdateAiAgent(id: number, data: unknown) {
  return request({ 
    method: 'put', 
    url: `/ai/ai_agent/update/${id}`, 
    data 
  })
}

/** 删除智能体（支持批量） */
export function fetchDeleteAiAgent(ids: number[]) {
  return request<void>({ 
    method: 'delete', 
    url: '/ai/ai_agent/delete', 
    data: ids 
  })
}

/** 批量修改智能体状态 */
export function fetchBatchSetAiAgentStatus(data: Api.SystemModule.BatchSetAvailable) {
  return request<void>({ 
    method: 'patch', 
    url: '/ai/ai_agent/available/setting', 
    data 
  })
}

/** 导出智能体 */
export function fetchExportAiAgent(data?: unknown) {
  return request<Blob>({ 
    method: 'post', 
    url: '/ai/ai_agent/export', 
    data, 
    responseType: 'blob' 
  })
}

/** 我的智能体列表 */
export async function fetchGetMyAiAgentList(params?: AgentSearchParams) {
  const page = await request<BackendPageResult<Record<string, unknown>>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/ai/ai_agent/my/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 智能体广场列表 */
export async function fetchGetSquareAiAgentList(params?: AgentSearchParams) {
  const page = await request<BackendPageResult<Record<string, unknown>>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/ai/ai_agent/square/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 收藏智能体列表 */
export function fetchGetFavoriteAiAgentList() {
  return request({ 
    method: 'get', 
    url: '/ai/ai_agent/favorite/list' 
  })
}

/** 可用知识库数据集 */
export function fetchGetAvailableKnowledgeDatasets(query?: Record<string, unknown>) {
  return request<unknown[] | { data?: unknown[]; items?: unknown[] }>({
    method: 'get',
    url: '/ai/ai_agent/knowledge/datasets',
    params: query,
  })
}

/** 删除私有智能体 */
export function fetchDeletePrivateAiAgent(id: number | string) {
  return request({ 
    method: 'delete', 
    url: `/ai/ai_agent/${id}/delete` 
  })
}

/** 发布智能体 */
export function fetchPublishAiAgent(id: number | string, body: unknown) {
  return request({ 
    method: 'post', 
    url: `/ai/ai_agent/${id}/publish`, 
    data: body 
  })
}

/** 管理智能体 */
export function fetchManageAiAgent(id: number | string, body: unknown) {
  return request({ 
    method: 'put', 
    url: `/ai/ai_agent/${id}/manage`, 
    data: body 
  })
}

/** 下线智能体 */
export function fetchOfflineAiAgent(id: number | string) {
  return request({ 
    method: 'post', 
    url: `/ai/ai_agent/${id}/offline` 
  })
}

/** 克隆智能体 */
export function fetchCloneAiAgent(id: number | string) {
  return request({ 
    method: 'post', 
    url: `/ai/ai_agent/${id}/clone` 
  })
}

/** 下载智能体导入模板 */
export function fetchDownloadAiAgentTemplate() {
  return request<Blob>({ 
    method: 'post', 
    url: '/ai/ai_agent/download/template', 
    responseType: 'blob' 
  })
}

/** 导入智能体 */
export function fetchImportAiAgent(body: FormData) {
  return request({ 
    method: 'post', 
    url: '/ai/ai_agent/import', 
    data: body, 
    headers: MULTIPART_HEADER 
  })
}

/** 个人 Token 概览 */
export function fetchGetPersonalTokenOverview(query?: Record<string, unknown>) {
  return request({ 
    method: 'get', 
    url: '/ai/ai_chat_token_stats/personal_overview', 
    params: query 
  })
}

const AgentAPI = {
  listAiAgent: fetchGetAiAgentList,
  listMyAiAgent: fetchGetMyAiAgentList,
  listSquareAiAgent: fetchGetSquareAiAgentList,
  listFavoriteAiAgent: fetchGetFavoriteAiAgentList,
  listAvailableKnowledgeDatasets: fetchGetAvailableKnowledgeDatasets,
  detailAiAgent: fetchGetAiAgentDetail,
  createAiAgent: fetchCreateAiAgent,
  updateAiAgent: fetchUpdateAiAgent,
  deleteAiAgent: fetchDeleteAiAgent,
  deletePrivateAiAgent: fetchDeletePrivateAiAgent,
  publishAiAgent: fetchPublishAiAgent,
  manageAiAgent: fetchManageAiAgent,
  offlineAiAgent: fetchOfflineAiAgent,
  cloneAiAgent: fetchCloneAiAgent,
  batchAiAgent: fetchBatchSetAiAgentStatus,
  exportAiAgent: fetchExportAiAgent,
  downloadTemplateAiAgent: fetchDownloadAiAgentTemplate,
  importAiAgent: fetchImportAiAgent,
}

export default AgentAPI

export const listMyAiAgentApi = fetchGetMyAiAgentList
export const listSquareAiAgentApi = fetchGetSquareAiAgentList
export const detailAiAgentApi = fetchGetAiAgentDetail
export const createAiAgentApi = fetchCreateAiAgent
export const updateAiAgentApi = fetchUpdateAiAgent
export const deletePrivateAiAgentApi = fetchDeletePrivateAiAgent
export const listFavoriteAiAgentApi = fetchGetFavoriteAiAgentList
export const publishAiAgentApi = fetchPublishAiAgent
export const cloneAiAgentApi = fetchCloneAiAgent
export const offlineAiAgentApi = fetchOfflineAiAgent
export const getPersonalTokenOverviewApi = fetchGetPersonalTokenOverview
export const manageAiAgentApi = fetchManageAiAgent
export const listAvailableKnowledgeDatasetsApi = fetchGetAvailableKnowledgeDatasets
