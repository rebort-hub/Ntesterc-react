import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { UI_AUTOMATION_BASE } from './constants'

const API_PATH = `${UI_AUTOMATION_BASE}/project`
const crud = createFlatCrudMethods(API_PATH)

/** UI 自动化项目列表 */
export function fetchListUiProject(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** UI 自动化项目详情 */
export function fetchDetailUiProject(id: number) {
  return crud.detail(id)
}

/** 创建 UI 自动化项目 */
export function fetchCreateUiProject(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 UI 自动化项目 */
export function fetchUpdateUiProject(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 UI 自动化项目 */
export function fetchDeleteUiProject(ids: number[]) {
  return crud.delete(ids)
}

const UiAutoProjectAPI = {
  listProject: fetchListUiProject,
  detailProject: fetchDetailUiProject,
  createProject: fetchCreateUiProject,
  updateProject: fetchUpdateUiProject,
  deleteProject: fetchDeleteUiProject,
}

export default UiAutoProjectAPI

export const listUiProjectApi = fetchListUiProject
export const detailUiProjectApi = fetchDetailUiProject
export const createUiProjectApi = fetchCreateUiProject
export const updateUiProjectApi = fetchUpdateUiProject
export const deleteUiProjectApi = fetchDeleteUiProject
