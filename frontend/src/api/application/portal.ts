import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'

type PortalSearchParams = Api.Common.CommonSearchParams & Record<string, unknown>

/** 应用门户分页列表 */
export async function fetchGetPortalAppList(params?: PortalSearchParams) {
  const page = await request<BackendPageResult<Record<string, unknown>>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/application/portal/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 应用门户详情 */
export function fetchGetPortalAppDetail(id: number) {
  return request({ 
    method: 'get', 
    url: `/application/portal/detail/${id}` 
  })
}

/** 创建应用门户 */
export function fetchCreatePortalApp(data: unknown) {
  return request({ 
    method: 'post', 
    url: '/application/portal/create', 
    data 
  })
}

/** 更新应用门户 */
export function fetchUpdatePortalApp(id: number, data: unknown) {
  return request({ 
    method: 'put', 
    url: `/application/portal/update/${id}`, 
    data 
  })
}

/** 删除应用门户（支持批量） */
export function fetchDeletePortalApp(ids: number[]) {
  return request<void>({ 
    method: 'delete', 
    url: '/application/portal/delete', 
    data: ids 
  })
}

/** 批量修改应用门户状态 */
export function fetchBatchSetPortalAppStatus(data: Api.SystemModule.BatchSetAvailable) {
  return request<void>({ 
    method: 'patch', 
    url: '/application/portal/available/setting', 
    data 
  })
}

const PortalAPI = {
  listApp: fetchGetPortalAppList,
  detailApp: fetchGetPortalAppDetail,
  createApp: fetchCreatePortalApp,
  updateApp: fetchUpdatePortalApp,
  deleteApp: fetchDeletePortalApp,
  batchApp: fetchBatchSetPortalAppStatus,
}

export default PortalAPI

export const listPortalAppApi = fetchGetPortalAppList
export const detailPortalAppApi = fetchGetPortalAppDetail
export const createPortalAppApi = fetchCreatePortalApp
export const updatePortalAppApi = fetchUpdatePortalApp
export const deletePortalAppApi = fetchDeletePortalApp
