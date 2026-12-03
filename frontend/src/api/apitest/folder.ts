import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/folder`
const crud = createFlatCrudMethods(API_PATH)

/** 接口目录列表 */
export function fetchListApiAutoFolder(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 接口目录详情 */
export function fetchDetailApiAutoFolder(id: number) {
  return crud.detail(id)
}

/** 创建接口目录 */
export function fetchCreateApiAutoFolder(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新接口目录 */
export function fetchUpdateApiAutoFolder(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除接口目录 */
export function fetchDeleteApiAutoFolder(ids: number[]) {
  return crud.delete(ids)
}

/** 接口目录树 */
export function fetchTreeApiAutoFolder(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/tree` 
  })
}

const ApiAutoFolderAPI = {
  listFolder: fetchListApiAutoFolder,
  detailFolder: fetchDetailApiAutoFolder,
  createFolder: fetchCreateApiAutoFolder,
  updateFolder: fetchUpdateApiAutoFolder,
  deleteFolder: fetchDeleteApiAutoFolder,
  treeFolder: fetchTreeApiAutoFolder,
}

export default ApiAutoFolderAPI

export const listApiAutoFolderApi = fetchListApiAutoFolder
export const detailApiAutoFolderApi = fetchDetailApiAutoFolder
export const treeApiAutoFolderApi = fetchTreeApiAutoFolder
export const createApiAutoFolderApi = fetchCreateApiAutoFolder
export const updateApiAutoFolderApi = fetchUpdateApiAutoFolder
export const deleteApiAutoFolderApi = fetchDeleteApiAutoFolder
