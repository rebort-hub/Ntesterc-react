import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/project`
const crud = createFlatCrudMethods(API_PATH)

/** 接口自动化项目列表 */
export function fetchListApiAutoProject(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 接口自动化项目详情 */
export function fetchDetailApiAutoProject(id: number) {
  return crud.detail(id)
}

/** 创建接口自动化项目 */
export function fetchCreateApiAutoProject(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新接口自动化项目 */
export function fetchUpdateApiAutoProject(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除接口自动化项目 */
export function fetchDeleteApiAutoProject(ids: number[]) {
  return crud.delete(ids)
}

/** 获取项目全局配置包 */
export function fetchGetApiAutoGlobalBundle(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/global-bundle` 
  })
}

/** 更新项目全局配置包 */
export function fetchPutApiAutoGlobalBundle(projectId: number, data: Record<string, unknown>) {
  return request({ 
    data, 
    method: 'put', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/global-bundle` 
  })
}

const ApiAutoProjectAPI = {
  listProject: fetchListApiAutoProject,
  detailProject: fetchDetailApiAutoProject,
  createProject: fetchCreateApiAutoProject,
  updateProject: fetchUpdateApiAutoProject,
  deleteProject: fetchDeleteApiAutoProject,
  getGlobalBundle: fetchGetApiAutoGlobalBundle,
  putGlobalBundle: fetchPutApiAutoGlobalBundle,
}

export default ApiAutoProjectAPI

export const listApiAutoProjectApi = fetchListApiAutoProject
export const detailApiAutoProjectApi = fetchDetailApiAutoProject
export const createApiAutoProjectApi = fetchCreateApiAutoProject
export const updateApiAutoProjectApi = fetchUpdateApiAutoProject
export const deleteApiAutoProjectApi = fetchDeleteApiAutoProject
export const getApiAutoGlobalBundleApi = fetchGetApiAutoGlobalBundle
export const putApiAutoGlobalBundleApi = fetchPutApiAutoGlobalBundle
