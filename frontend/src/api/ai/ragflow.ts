import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'
import { MULTIPART_HEADER } from '@/api/shared/invoke'

type DatasetSearchParams = Api.Common.CommonSearchParams & Record<string, unknown>

/** 数据集分页列表 */
export async function fetchGetDatasetList(params?: DatasetSearchParams) {
  const page = await request<BackendPageResult<Record<string, unknown>>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/ai/ai_ragflow/datasets',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 创建数据集 */
export function fetchCreateDataset(body: unknown) {
  return request({ 
    method: 'post', 
    url: '/ai/ai_ragflow/datasets', 
    data: body 
  })
}

/** 删除数据集 */
export function fetchDeleteDatasets(body: unknown) {
  return request({ 
    method: 'delete', 
    url: '/ai/ai_ragflow/datasets', 
    data: body 
  })
}

/** 更新数据集 */
export function fetchUpdateDataset(datasetId: string | number, body: unknown) {
  return request({ 
    method: 'put', 
    url: `/ai/ai_ragflow/datasets/${datasetId}`, 
    data: body 
  })
}

/** 文档分页列表 */
export async function fetchGetDocumentList(
  datasetId: string | number,
  params?: Api.Common.CommonSearchParams & Record<string, unknown>,
) {
  const page = await request<BackendPageResult<Record<string, unknown>>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: `/ai/ai_ragflow/datasets/${datasetId}/documents`,
  })

  return adaptBackendPage(page, params ?? {})
}

/** 上传文档 */
export function fetchUploadDocuments(datasetId: string | number, body: FormData) {
  return request({
    method: 'post',
    url: `/ai/ai_ragflow/datasets/${datasetId}/documents`,
    data: body,
    headers: MULTIPART_HEADER,
  })
}

/** 删除文档 */
export function fetchDeleteDocuments(datasetId: string | number, body: unknown) {
  return request({ 
    method: 'delete', 
    url: `/ai/ai_ragflow/datasets/${datasetId}/documents`, 
    data: body 
  })
}

/** 解析文档 */
export function fetchParseDocuments(datasetId: string | number, body: unknown) {
  return request({ 
    method: 'post', 
    url: `/ai/ai_ragflow/datasets/${datasetId}/chunks`, 
    data: body 
  })
}

/** 数据集权限规则 */
export function fetchGetDatasetAuthRules(datasetId: string | number) {
  return request({ 
    method: 'get', 
    url: `/ai/ai_ragflow/datasets/${datasetId}/auth` 
  })
}

/** 更新数据集权限规则 */
export function fetchUpdateDatasetAuthRules(datasetId: string | number, body: unknown) {
  return request({ 
    method: 'put', 
    url: `/ai/ai_ragflow/datasets/${datasetId}/auth`, 
    data: body 
  })
}

const RagflowAPI = {
  listDatasets: fetchGetDatasetList,
  createDataset: fetchCreateDataset,
  deleteDatasets: fetchDeleteDatasets,
  updateDataset: fetchUpdateDataset,
  listDocuments: fetchGetDocumentList,
  uploadDocuments: fetchUploadDocuments,
  deleteDocuments: fetchDeleteDocuments,
  listDatasetAuthRules: fetchGetDatasetAuthRules,
  updateDatasetAuthRules: fetchUpdateDatasetAuthRules,
}

export default RagflowAPI

export const listDatasetsApi = fetchGetDatasetList
export const listDocumentsApi = fetchGetDocumentList
export const createDatasetApi = fetchCreateDataset
export const deleteDatasetsApi = fetchDeleteDatasets
export const updateDatasetApi = fetchUpdateDataset
export const uploadDocumentsApi = fetchUploadDocuments
export const deleteDocumentsApi = fetchDeleteDocuments
export const parseDocumentsApi = fetchParseDocuments
export const listDatasetAuthRulesApi = fetchGetDatasetAuthRules
export const updateDatasetAuthRulesApi = fetchUpdateDatasetAuthRules
