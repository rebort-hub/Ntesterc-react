import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, fetchAllBackendPages, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'

type PositionSearchParams = Api.SystemModule.PositionSearchParams

/** 岗位分页列表 */
export async function fetchGetPositionList(params?: PositionSearchParams) {
  const page = await request<BackendPageResult<Api.SystemModule.Position>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/system/position/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 岗位详情 */
export function fetchGetPositionDetail(id: number) {
  return request<Api.SystemModule.Position>({
    method: 'get',
    url: `/system/position/detail/${id}`,
  })
}

/** 创建岗位 */
export function fetchCreatePosition(data: Api.SystemModule.PositionForm) {
  return request<Api.SystemModule.Position>({
    method: 'post',
    url: '/system/position/create',
    data,
  })
}

/** 更新岗位 */
export function fetchUpdatePosition(id: number, data: Api.SystemModule.PositionForm) {
  return request<Api.SystemModule.Position>({
    method: 'put',
    url: `/system/position/update/${id}`,
    data,
  })
}

/** 删除岗位（支持批量） */
export function fetchDeletePosition(ids: number[]) {
  return request<void>({
    method: 'delete',
    url: '/system/position/delete',
    data: ids,
  })
}

/** 批量修改岗位状态 */
export function fetchBatchSetPositionStatus(data: Api.SystemModule.BatchSetAvailable) {
  return request<void>({
    method: 'patch',
    url: '/system/position/available/setting',
    data,
  })
}

/** 导出岗位 */
export function fetchExportPosition(data?: unknown) {
  return request<Blob>({
    method: 'post',
    url: '/system/position/export',
    data,
    responseType: 'blob',
  })
}

/** 岗位下拉选项（仅启用） */
export async function fetchGetPositionOptions() {
  return fetchAllBackendPages<Api.SystemModule.IdNameItem & { status?: string }>(async ({ current, size }) => {
    return request<BackendPageResult<Api.SystemModule.IdNameItem & { status?: string }>>({
      method: 'get',
      params: { page_no: current, page_size: size, status: '0' },
      url: '/system/position/list',
    })
  })
}

const PositionAPI = {
  listPosition: fetchGetPositionList,
  detailPosition: fetchGetPositionDetail,
  createPosition: fetchCreatePosition,
  updatePosition: fetchUpdatePosition,
  deletePosition: fetchDeletePosition,
  batchPosition: fetchBatchSetPositionStatus,
  exportPosition: fetchExportPosition,
}

export default PositionAPI

export const listPositionApi = fetchGetPositionList
export const getPositionDetailApi = fetchGetPositionDetail
export const createPositionApi = fetchCreatePosition
export const updatePositionApi = fetchUpdatePosition
export const deletePositionApi = fetchDeletePosition
export const batchPositionApi = fetchBatchSetPositionStatus
export const exportPositionApi = fetchExportPosition
