import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'
import { MULTIPART_HEADER } from '@/api/shared/invoke'

type ResourceSearchParams = Api.SystemModule.ResourceSearchParams

/** 资源目录列表 */
export async function fetchGetResourceList(params?: ResourceSearchParams) {
  const page = await request<BackendPageResult<Api.SystemModule.Resource>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/monitor/resource/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 上传资源文件 */
export function fetchUploadResource(body: FormData) {
  return request<Record<string, unknown>>({
    method: 'post',
    url: '/monitor/resource/upload',
    data: body,
    headers: MULTIPART_HEADER,
  })
}

/** 下载资源文件 */
export function fetchDownloadResource(path: string) {
  return request<Blob>({
    method: 'get',
    url: '/monitor/resource/download',
    params: { path },
    responseType: 'blob',
  })
}

/** 删除资源 */
export function fetchDeleteResource(paths: string[]) {
  return request<void>({
    method: 'delete',
    url: '/monitor/resource/delete',
    data: paths,
  })
}

/** 移动资源 */
export function fetchMoveResource(data: Api.SystemModule.ResourceMoveForm) {
  return request<void>({
    method: 'post',
    url: '/monitor/resource/move',
    data,
  })
}

/** 复制资源 */
export function fetchCopyResource(data: Api.SystemModule.ResourceMoveForm) {
  return request<void>({
    method: 'post',
    url: '/monitor/resource/copy',
    data,
  })
}

/** 重命名资源 */
export function fetchRenameResource(data: Api.SystemModule.ResourceRenameForm) {
  return request<void>({
    method: 'post',
    url: '/monitor/resource/rename',
    data,
  })
}

/** 创建资源目录 */
export function fetchCreateResourceDirectory(data: Api.SystemModule.ResourceCreateDirForm) {
  return request<void>({
    method: 'post',
    url: '/monitor/resource/create-dir',
    data,
  })
}

/** 导出资源 */
export function fetchExportResource(params?: ResourceSearchParams) {
  const { current: _current, size: _size, page_no: _pageNo, page_size: _pageSize, ...search } = params ?? {}

  return request<Blob>({
    method: 'post',
    url: '/monitor/resource/export',
    params: toBackendPageParams(search),
    responseType: 'blob',
  })
}

function getResourceBaseName(fileUrl: string) {
  const normalized = fileUrl.split('?')[0] ?? fileUrl
  const parts = normalized.split('/').filter(Boolean)
  return parts.at(-1) ?? fileUrl
}

/** 构建移动/复制目标路径 */
export function buildResourceTargetPath(sourceUrl: string, targetDir: string) {
  const name = getResourceBaseName(sourceUrl)
  const dir = targetDir.replace(/^\/+|\/+$/g, '')
  return dir ? `${dir}/${name}` : name
}

const ResourceAPI = {
  listResource: fetchGetResourceList,
  uploadFile: fetchUploadResource,
  downloadFile: fetchDownloadResource,
  deleteResource: fetchDeleteResource,
  moveResource: fetchMoveResource,
  copyResource: fetchCopyResource,
  renameResource: fetchRenameResource,
  createDirectory: fetchCreateResourceDirectory,
  exportResource: fetchExportResource,
}

export default ResourceAPI

export const listResourceApi = fetchGetResourceList
export const uploadResourceApi = fetchUploadResource
export const deleteResourceApi = fetchDeleteResource
export const createDirectoryApi = fetchCreateResourceDirectory
export const renameResourceApi = fetchRenameResource
