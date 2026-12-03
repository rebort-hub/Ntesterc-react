import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'

type LogSearchParams = Api.SystemModule.LogSearchParams

/** 日志分页列表 */
export async function fetchGetLogList(params?: LogSearchParams) {
  const page = await request<BackendPageResult<Api.SystemModule.Log>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/system/log/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 日志详情 */
export function fetchGetLogDetail(id: number) {
  return request<Api.SystemModule.Log>({
    method: 'get',
    url: `/system/log/detail/${id}`,
  })
}

/** 删除日志（支持批量） */
export function fetchDeleteLog(ids: number[]) {
  return request<void>({
    method: 'delete',
    url: '/system/log/delete',
    data: ids,
  })
}

/** 导出日志 */
export function fetchExportLog(data?: unknown) {
  return request<Blob>({
    method: 'post',
    url: '/system/log/export',
    data,
    responseType: 'blob',
  })
}

const LogAPI = {
  listLog: fetchGetLogList,
  detailLog: fetchGetLogDetail,
  deleteLog: fetchDeleteLog,
  exportLog: fetchExportLog,
}

export default LogAPI

export const listLogApi = fetchGetLogList
export const getLogDetailApi = fetchGetLogDetail
export const deleteLogApi = fetchDeleteLog
export const exportLogApi = fetchExportLog
