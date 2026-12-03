import { request } from '@/api/request'

export {
  default,
  batchDeleteFileApi,
  batchUploadFileApi,
  deleteFileApi,
  FILE_TYPE_OPTIONS,
  FileTypeLabels,
  formatFileSize,
  getFileDetailApi,
  getFileStatisticsApi,
  getStorageConfigApi,
  getStorageConfigDetailApi,
  listFileApi,
  STORAGE_TYPE_OPTIONS,
  StorageTypeLabels,
  updateStorageConfigApi,
  uploadFileApi,
} from '@/api/monitor/file'

/** 通用文件下载（头像等场景） */
export function fetchDownloadCommonFile(body: { file_path: string; delete?: boolean }) {
  return request({ 
    method: 'post', 
    url: '/common/file/download', 
    data: body 
  })
}

/** 通用文件上传 */
export function fetchUploadCommonFile(body: FormData) {
  return request({
    method: 'post',
    url: '/common/file/upload',
    data: body,
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export const downloadCommonFileApi = fetchDownloadCommonFile
export const commonUploadFileApi = fetchUploadCommonFile
