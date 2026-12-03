import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'

type OnlineSearchParams = Api.SystemModule.OnlineSearchParams

/** 在线用户分页列表 */
export async function fetchGetOnlineList(params?: OnlineSearchParams) {
  const page = await request<BackendPageResult<Api.SystemModule.OnlineUser>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/monitor/online/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 强退在线用户 */
export function fetchDeleteOnline(sessionId: string) {
  return request<void>({
    method: 'delete',
    url: '/monitor/online/delete',
    data: JSON.stringify(sessionId),
    headers: { 'Content-Type': 'application/json' },
  })
}

/** 强退所有在线用户 */
export function fetchClearOnline() {
  return request<void>({ method: 'delete', url: '/monitor/online/clear' })
}

const OnlineAPI = {
  listOnline: fetchGetOnlineList,
  deleteOnline: fetchDeleteOnline,
  clearOnline: fetchClearOnline,
}

export default OnlineAPI

export const listOnlineApi = fetchGetOnlineList
export const deleteOnlineApi = fetchDeleteOnline
export const clearOnlineApi = fetchClearOnline
