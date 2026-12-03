import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { UI_AUTOMATION_BASE } from './constants'

const API_PATH = `${UI_AUTOMATION_BASE}/case`
const crud = createFlatCrudMethods(API_PATH)

/** UI 自动化用例列表 */
export function fetchListUiCase(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** UI 自动化用例详情 */
export function fetchDetailUiCase(id: number) {
  return crud.detail(id)
}

/** 创建 UI 自动化用例 */
export function fetchCreateUiCase(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 UI 自动化用例 */
export function fetchUpdateUiCase(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 UI 自动化用例 */
export function fetchDeleteUiCase(ids: number[], permanent = false) {
  return request({
    data: ids,
    method: 'delete',
    params: { permanent },
    url: `${API_PATH}/delete`,
  })
}

/** 恢复回收站用例 */
export function fetchRestoreUiCase(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/restore/${id}` 
  })
}

/** 更新用例编排流程 */
export function fetchUpdateUiCaseFlow(id: number, body: { flow_data: string; case_status?: string }) {
  return request({ data: body, method: 'put', url: `${API_PATH}/flow/${id}` })
}

const UiAutoCaseAPI = {
  listCase: fetchListUiCase,
  detailCase: fetchDetailUiCase,
  createCase: fetchCreateUiCase,
  updateCase: fetchUpdateUiCase,
  deleteCase: fetchDeleteUiCase,
  restoreCase: fetchRestoreUiCase,
  updateCaseFlow: fetchUpdateUiCaseFlow,
}

export default UiAutoCaseAPI

export const listUiCaseApi = fetchListUiCase
export const detailUiCaseApi = fetchDetailUiCase
export const createUiCaseApi = fetchCreateUiCase
export const updateUiCaseApi = fetchUpdateUiCase
export const deleteUiCaseApi = fetchDeleteUiCase
export const restoreUiCaseApi = fetchRestoreUiCase
export const updateUiCaseFlowApi = fetchUpdateUiCaseFlow
