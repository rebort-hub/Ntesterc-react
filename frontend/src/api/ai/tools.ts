import { request } from '@/api/request'

/** 内部工具列表 */
export function fetchGetInternalToolsList(forceRefresh = false) {
  return request<{ tools?: unknown[]; data?: { tools?: unknown[] } }>({
    method: 'get',
    url: '/ai/ai_tools/list',
    params: { force_refresh: forceRefresh },
  })
}

const ToolsAPI = {
  listInternalTools: fetchGetInternalToolsList,
}

export default ToolsAPI

export const listToolsApi = fetchGetInternalToolsList
export const listInternalToolsApi = fetchGetInternalToolsList
