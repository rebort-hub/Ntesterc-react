import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { UI_AUTOMATION_BASE } from './constants'

const API_PATH = `${UI_AUTOMATION_BASE}/suite`
const crud = createFlatCrudMethods(API_PATH)

/** UI 自动化用例集列表 */
export function fetchListUiSuite(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** UI 自动化用例集详情 */
export function fetchDetailUiSuite(id: number) {
  return crud.detail(id)
}

/** 创建 UI 自动化用例集 */
export function fetchCreateUiSuite(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 UI 自动化用例集 */
export function fetchUpdateUiSuite(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 UI 自动化用例集 */
export function fetchDeleteUiSuite(ids: number[]) {
  return crud.delete(ids)
}

/** UI 自动化用例集树 */
export function fetchTreeUiSuite(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/tree` 
  })
}

const UiAutoSuiteAPI = {
  listSuite: fetchListUiSuite,
  detailSuite: fetchDetailUiSuite,
  createSuite: fetchCreateUiSuite,
  updateSuite: fetchUpdateUiSuite,
  deleteSuite: fetchDeleteUiSuite,
  treeSuite: fetchTreeUiSuite,
}

export default UiAutoSuiteAPI

export const listUiSuiteApi = fetchListUiSuite
export const detailUiSuiteApi = fetchDetailUiSuite
export const createUiSuiteApi = fetchCreateUiSuite
export const updateUiSuiteApi = fetchUpdateUiSuite
export const deleteUiSuiteApi = fetchDeleteUiSuite
export const treeUiSuiteApi = fetchTreeUiSuite
