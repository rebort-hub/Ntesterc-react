import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'
import { MULTIPART_HEADER } from '@/api/shared/invoke'

type McpSearchParams = Api.Common.CommonSearchParams & Record<string, unknown>

/** MCP 分页列表 */
export async function fetchGetMcpList(params?: McpSearchParams) {
  const page = await request<BackendPageResult<Record<string, unknown>>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/ai/ai_mcp/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** MCP 详情 */
export function fetchGetMcpDetail(id: number) {
  return request({ 
    method: 'get', 
    url: `/ai/ai_mcp/detail/${id}` 
  })
}

/** 创建 MCP */
export function fetchCreateMcp(data: unknown) {
  return request({ 
    method: 'post', 
    url: '/ai/ai_mcp/create', 
    data 
  })
}

/** 更新 MCP */
export function fetchUpdateMcp(id: number, data: unknown) {
  return request({ 
    method: 'put', 
    url: `/ai/ai_mcp/update/${id}`, 
    data 
  })
}

/** 删除 MCP（支持批量） */
export function fetchDeleteMcp(ids: number[]) {
  return request<void>({ 
    method: 'delete', 
    url: '/ai/ai_mcp/delete', 
    data: ids 
  })
}

/** 批量修改 MCP 状态 */
export function fetchBatchSetMcpStatus(data: Api.SystemModule.BatchSetAvailable) {
  return request<void>({ 
    method: 'patch', 
    url: '/ai/ai_mcp/available/setting', 
    data 
  })
}

/** 导出 MCP */
export function fetchExportMcp(data?: unknown) {
  return request<Blob>({ 
    method: 'post', 
    url: '/ai/ai_mcp/export', 
    data, 
    responseType: 'blob' 
  })
}

/** 下载 MCP 导入模板 */
export function fetchDownloadMcpTemplate() {
  return request<Blob>({ 
    method: 'post', 
    url: '/ai/ai_mcp/download/template', 
    responseType: 'blob' 
  })
}

/** 导入 MCP */
export function fetchImportMcp(body: FormData) {
  return request({ 
    method: 'post', 
    url: '/ai/ai_mcp/import', 
    data: body, 
    headers: MULTIPART_HEADER 
  })
}

const McpAPI = {
  listAiMcp: fetchGetMcpList,
  detailAiMcp: fetchGetMcpDetail,
  createAiMcp: fetchCreateMcp,
  updateAiMcp: fetchUpdateMcp,
  deleteAiMcp: fetchDeleteMcp,
  batchAiMcp: fetchBatchSetMcpStatus,
  exportAiMcp: fetchExportMcp,
  downloadTemplateAiMcp: fetchDownloadMcpTemplate,
  importAiMcp: fetchImportMcp,
}

export default McpAPI

export const listMcpApi = fetchGetMcpList
export const detailMcpApi = fetchGetMcpDetail
export const createMcpApi = fetchCreateMcp
export const updateMcpApi = fetchUpdateMcp
export const deleteMcpApi = fetchDeleteMcp
export const exportMcpApi = fetchExportMcp
export const importMcpApi = fetchImportMcp
export const downloadMcpTemplateApi = fetchDownloadMcpTemplate

export const BUILTIN_RAGFLOW_MCP_URL = 'http://127.0.0.1:9024/mcp'

const normalizeMcpEndpoint = (value?: string): string =>
  String(value || '')
    .trim()
    .replace(/\/+$/, '')
    .toLowerCase()

export const isBuiltinRagflowMcp = (mcp?: { config?: string } | null): boolean => {
  if (!mcp?.config) return false
  try {
    const parsed = JSON.parse(mcp.config)
    const servers = parsed?.mcpServers
    if (!servers || typeof servers !== 'object') return false
    const targetUrl = normalizeMcpEndpoint(BUILTIN_RAGFLOW_MCP_URL)
    return Object.values(servers).some((server: any) => {
      if (!server || typeof server !== 'object') return false
      const endpoint = normalizeMcpEndpoint(server.url || server.baseUrl)
      return endpoint === targetUrl
    })
  } catch {
    return false
  }
}
