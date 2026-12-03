import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'

type NoticeSearchParams = Api.SystemModule.NoticeSearchParams

/** 通知公告分页列表 */
export async function fetchGetNoticeList(params?: NoticeSearchParams) {
  const page = await request<BackendPageResult<Api.SystemModule.Notice>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/system/notice/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 通知公告详情 */
export function fetchGetNoticeDetail(id: number) {
  return request<Api.SystemModule.Notice>({
    method: 'get',
    url: `/system/notice/detail/${id}`,
  })
}

/** 创建通知公告 */
export function fetchCreateNotice(data: Api.SystemModule.NoticeForm) {
  return request<Api.SystemModule.Notice>({
    method: 'post',
    url: '/system/notice/create',
    data,
  })
}

/** 更新通知公告 */
export function fetchUpdateNotice(id: number, data: Api.SystemModule.NoticeForm) {
  return request<Api.SystemModule.Notice>({
    method: 'put',
    url: `/system/notice/update/${id}`,
    data,
  })
}

/** 删除通知公告（支持批量） */
export function fetchDeleteNotice(ids: number[]) {
  return request<void>({
    method: 'delete',
    url: '/system/notice/delete',
    data: ids,
  })
}

/** 批量修改通知公告状态 */
export function fetchBatchSetNoticeStatus(data: Api.SystemModule.BatchSetAvailable) {
  return request<void>({
    method: 'patch',
    url: '/system/notice/available/setting',
    data,
  })
}

/** 导出通知公告 */
export function fetchExportNotice(data?: unknown) {
  return request<Blob>({
    method: 'post',
    url: '/system/notice/export',
    data,
    responseType: 'blob',
  })
}

/** 可用通知公告列表 */
export async function fetchGetAvailableNoticeList() {
  const page = await request<BackendPageResult<Api.SystemModule.Notice>>({
    method: 'get',
    url: '/system/notice/available',
  })

  return adaptBackendPage(page, { current: 1, size: 50 })
}

const NoticeAPI = {
  listNotice: fetchGetNoticeList,
  detailNotice: fetchGetNoticeDetail,
  createNotice: fetchCreateNotice,
  updateNotice: fetchUpdateNotice,
  deleteNotice: fetchDeleteNotice,
  batchNotice: fetchBatchSetNoticeStatus,
  exportNotice: fetchExportNotice,
  listNoticeAvailable: fetchGetAvailableNoticeList,
}

export default NoticeAPI

export const listNoticeApi = fetchGetNoticeList
export const getNoticeDetailApi = fetchGetNoticeDetail
export const createNoticeApi = fetchCreateNotice
export const updateNoticeApi = fetchUpdateNotice
export const deleteNoticeApi = fetchDeleteNotice
export const batchNoticeApi = fetchBatchSetNoticeStatus
export const exportNoticeApi = fetchExportNotice
export const listNoticeAvailableApi = fetchGetAvailableNoticeList
