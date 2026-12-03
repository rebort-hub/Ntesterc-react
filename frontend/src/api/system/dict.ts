import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'

type DictTypeSearchParams = Api.SystemModule.DictTypeSearchParams
type DictDataSearchParams = Api.SystemModule.DictDataSearchParams

/** 字典类型分页列表 */
export async function fetchGetDictTypeList(params?: DictTypeSearchParams) {
  const page = await request<BackendPageResult<Api.SystemModule.DictType>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/system/dict/type/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 全部字典类型 */
export function fetchGetDictTypeOptions() {
  return request<Api.SystemModule.DictType[]>({
    method: 'get',
    url: '/system/dict/type/optionselect',
  })
}

/** 字典类型详情 */
export function fetchGetDictTypeDetail(id: number) {
  return request<Api.SystemModule.DictType>({
    method: 'get',
    url: `/system/dict/type/detail/${id}`,
  })
}

/** 创建字典类型 */
export function fetchCreateDictType(data: Api.SystemModule.DictTypeForm) {
  return request<Api.SystemModule.DictType>({
    method: 'post',
    url: '/system/dict/type/create',
    data,
  })
}

/** 更新字典类型 */
export function fetchUpdateDictType(id: number, data: Api.SystemModule.DictTypeForm) {
  return request<Api.SystemModule.DictType>({
    method: 'put',
    url: `/system/dict/type/update/${id}`,
    data,
  })
}

/** 删除字典类型 */
export function fetchDeleteDictType(ids: number[]) {
  return request<void>({
    method: 'delete',
    url: '/system/dict/type/delete',
    data: ids,
  })
}

/** 批量修改字典类型状态 */
export function fetchBatchSetDictTypeStatus(data: Api.SystemModule.BatchSetAvailable) {
  return request<void>({
    method: 'patch',
    url: '/system/dict/type/available/setting',
    data,
  })
}

/** 导出字典类型 */
export function fetchExportDictType(data?: unknown) {
  return request<Blob>({
    method: 'post',
    url: '/system/dict/type/export',
    data,
    responseType: 'blob',
  })
}

/** 字典数据分页列表 */
export async function fetchGetDictDataList(params?: DictDataSearchParams) {
  const page = await request<BackendPageResult<Api.SystemModule.DictData>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/system/dict/data/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 字典数据详情 */
export function fetchGetDictDataDetail(id: number) {
  return request<Api.SystemModule.DictData>({
    method: 'get',
    url: `/system/dict/data/detail/${id}`,
  })
}

/** 创建字典数据 */
export function fetchCreateDictData(data: Api.SystemModule.DictDataForm) {
  return request<Api.SystemModule.DictData>({
    method: 'post',
    url: '/system/dict/data/create',
    data,
  })
}

/** 更新字典数据 */
export function fetchUpdateDictData(id: number, data: Api.SystemModule.DictDataForm) {
  return request<Api.SystemModule.DictData>({
    method: 'put',
    url: `/system/dict/data/update/${id}`,
    data,
  })
}

/** 删除字典数据 */
export function fetchDeleteDictData(ids: number[]) {
  return request<void>({
    method: 'delete',
    url: '/system/dict/data/delete',
    data: ids,
  })
}

/** 批量修改字典数据状态 */
export function fetchBatchSetDictDataStatus(data: Api.SystemModule.BatchSetAvailable) {
  return request<void>({
    method: 'patch',
    url: '/system/dict/data/available/setting',
    data,
  })
}

/** 导出字典数据 */
export function fetchExportDictData(data?: unknown) {
  return request<Blob>({
    method: 'post',
    url: '/system/dict/data/export',
    data,
    responseType: 'blob',
  })
}

/** 按类型获取初始化字典 */
export function fetchGetInitDict(dictType: string) {
  return request({ 
    method: 'get', 
    url: `/system/dict/data/info/${dictType}` 
  })
}

const DictAPI = {
  listDictType: fetchGetDictTypeList,
  detailDictType: fetchGetDictTypeDetail,
  createDictType: fetchCreateDictType,
  updateDictType: fetchUpdateDictType,
  deleteDictType: fetchDeleteDictType,
  batchDictType: fetchBatchSetDictTypeStatus,
  exportDictType: fetchExportDictType,
  optionDictType: fetchGetDictTypeOptions,
  listDictData: fetchGetDictDataList,
  detailDictData: fetchGetDictDataDetail,
  createDictData: fetchCreateDictData,
  updateDictData: fetchUpdateDictData,
  deleteDictData: fetchDeleteDictData,
  batchDictData: fetchBatchSetDictDataStatus,
  exportDictData: fetchExportDictData,
  getInitDict: fetchGetInitDict,
}

export default DictAPI

export const listDictTypeApi = fetchGetDictTypeList
export const getDictTypeDetailApi = fetchGetDictTypeDetail
export const createDictTypeApi = fetchCreateDictType
export const updateDictTypeApi = fetchUpdateDictType
export const deleteDictTypeApi = fetchDeleteDictType
export const batchDictTypeApi = fetchBatchSetDictTypeStatus
export const exportDictTypeApi = fetchExportDictType
export const optionDictTypeApi = fetchGetDictTypeOptions
export const listDictDataApi = fetchGetDictDataList
export const getDictDataDetailApi = fetchGetDictDataDetail
export const createDictDataApi = fetchCreateDictData
export const updateDictDataApi = fetchUpdateDictData
export const deleteDictDataApi = fetchDeleteDictData
export const batchDictDataApi = fetchBatchSetDictDataStatus
export const exportDictDataApi = fetchExportDictData
export const getInitDictApi = fetchGetInitDict
