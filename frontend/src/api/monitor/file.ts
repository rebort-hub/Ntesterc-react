import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'
import { MULTIPART_HEADER } from '@/api/shared/invoke'

export const StorageTypeLabels: Record<string, string> = {
  local: '本地存储',
  aliyun_oss: '阿里云 OSS',
  tencent_cos: '腾讯云 COS',
  qiniu: '七牛云',
  minio: 'MinIO',
}

export const FileTypeLabels: Record<string, string> = {
  image: '图片',
  document: '文档',
  video: '视频',
  audio: '音频',
  archive: '压缩包',
  other: '其他',
}

export const STORAGE_TYPE_OPTIONS = Object.entries(StorageTypeLabels).map(([value, label]) => ({
  value,
  label,
}))

export const FILE_TYPE_OPTIONS = Object.entries(FileTypeLabels).map(([value, label]) => ({
  value,
  label,
}))

export function formatFileSize(bytes: number): string {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`
}

type FileSearchParams = Api.SystemModule.FileSearchParams

/** 文件分页列表 */
export async function fetchGetFileList(params?: FileSearchParams) {
  const page = await request<BackendPageResult<Api.SystemModule.FileItem>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/monitor/file/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 文件详情 */
export function fetchGetFileDetail(id: number) {
  return request<Api.SystemModule.FileItem>({
    method: 'get',
    url: `/monitor/file/detail/${id}`,
  })
}

/** 上传文件 */
export function fetchUploadFile(body: FormData, folder = '') {
  return request<{ file_url: string }>({
    method: 'post',
    url: '/monitor/file/upload',
    data: body,
    headers: MULTIPART_HEADER,
    params: { folder },
  })
}

/** 批量上传文件 */
export function fetchBatchUploadFile(body: FormData, folder = '') {
  return request({
    method: 'post',
    url: '/monitor/file/upload/batch',
    data: body,
    headers: MULTIPART_HEADER,
    params: { folder },
  })
}

/** 删除文件 */
export function fetchDeleteFile(id: number) {
  return request<void>({ 
    method: 'delete', 
    url: `/monitor/file/delete/${id}` 
  })
}

/** 批量删除文件 */
export function fetchBatchDeleteFile(ids: number[]) {
  return request<void>({
    method: 'post',
    url: '/monitor/file/delete/batch',
    data: { ids },
  })
}

/** 文件统计 */
export function fetchGetFileStatistics() {
  return request({ 
    method: 'get', 
    url: '/monitor/file/statistics' 
  })
}

/** 存储配置摘要 */
export function fetchGetStorageConfig() {
  return request({ 
    method: 'get', 
    url: '/monitor/file/storage-config' 
  })
}

/** 存储配置详情 */
export function fetchGetStorageConfigDetail() {
  return request({ 
    method: 'get', 
    url: '/monitor/file/storage-config/detail' 
  })
}

/** 更新存储配置 */
export function fetchUpdateStorageConfig(body: Record<string, unknown>) {
  return request({ 
    method: 'put', 
    url: '/monitor/file/storage-config', 
    data: body 
  })
}

/** 下载文件 */
export function fetchDownloadFile(id: number) {
  return request<Blob>({
    method: 'get',
    url: `/monitor/file/download/${id}`,
    responseType: 'blob',
  })
}

/** 导出文件列表 */
export function fetchExportFile(params?: FileSearchParams) {
  const { current: _current, size: _size, page_no: _pageNo, page_size: _pageSize, ...search } = params ?? {}

  return request<Blob>({
    method: 'post',
    url: '/monitor/file/export',
    params: toBackendPageParams(search),
    responseType: 'blob',
  })
}

/** 创建文件夹 */
export function fetchCreateFileDirectory(body: { parent_path?: string; dir_name: string }) {
  return request({ 
    method: 'post', 
    url: '/monitor/file/create-dir', 
    data: body 
  })
}

/** 移动文件 */
export function fetchMoveFile(body: { id: number; target_folder: string }) {
  return request({ 
    method: 'post', 
    url: '/monitor/file/move', 
    data: body 
  })
}

const FileAPI = {
  list: fetchGetFileList,
  detail: fetchGetFileDetail,
  upload: fetchUploadFile,
  batchUpload: fetchBatchUploadFile,
  delete: fetchDeleteFile,
  batchDelete: fetchBatchDeleteFile,
  statistics: fetchGetFileStatistics,
  storageConfig: fetchGetStorageConfig,
  storageConfigDetail: fetchGetStorageConfigDetail,
  updateStorageConfig: fetchUpdateStorageConfig,
  download: fetchDownloadFile,
  export: fetchExportFile,
  createDirectory: fetchCreateFileDirectory,
  move: fetchMoveFile,
}

export default FileAPI

export const listFileApi = fetchGetFileList
export const getFileDetailApi = fetchGetFileDetail
export const uploadFileApi = fetchUploadFile
export const batchUploadFileApi = fetchBatchUploadFile
export const deleteFileApi = fetchDeleteFile
export const batchDeleteFileApi = fetchBatchDeleteFile
export const getFileStatisticsApi = fetchGetFileStatistics
export const getStorageConfigApi = fetchGetStorageConfig
export const getStorageConfigDetailApi = fetchGetStorageConfigDetail
export const updateStorageConfigApi = fetchUpdateStorageConfig
export const downloadFileApi = fetchDownloadFile
export const exportFileApi = fetchExportFile
export const createFileDirectoryApi = fetchCreateFileDirectory
export const moveFileApi = fetchMoveFile
