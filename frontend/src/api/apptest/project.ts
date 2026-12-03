import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { APP_AUTOMATION_BASE } from './constants'

const API_PATH = `${APP_AUTOMATION_BASE}/project`
const crud = createFlatCrudMethods(API_PATH)

/** App 自动化项目列表 */
export function fetchListAppProject(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** App 自动化项目详情 */
export function fetchDetailAppProject(id: number) {
  return crud.detail(id)
}

/** 创建 App 自动化项目 */
export function fetchCreateAppProject(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 App 自动化项目 */
export function fetchUpdateAppProject(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 App 自动化项目 */
export function fetchDeleteAppProject(ids: number[]) {
  return crud.delete(ids)
}

const AppAutoProjectAPI = {
  listProject: fetchListAppProject,
  detailProject: fetchDetailAppProject,
  createProject: fetchCreateAppProject,
  updateProject: fetchUpdateAppProject,
  deleteProject: fetchDeleteAppProject,
}

export default AppAutoProjectAPI

export const listAppProjectApi = fetchListAppProject
export const detailAppProjectApi = fetchDetailAppProject
export const createAppProjectApi = fetchCreateAppProject
export const updateAppProjectApi = fetchUpdateAppProject
export const deleteAppProjectApi = fetchDeleteAppProject
