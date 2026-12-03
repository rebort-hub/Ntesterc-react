import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { UI_AUTOMATION_BASE } from './constants'

const API_PATH = `${UI_AUTOMATION_BASE}/element`
const crud = createFlatCrudMethods(API_PATH)

/** UI 自动化元素列表 */
export function fetchListUiElement(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** UI 自动化元素详情 */
export function fetchDetailUiElement(id: number) {
  return crud.detail(id)
}

/** 创建 UI 自动化元素 */
export function fetchCreateUiElement(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 UI 自动化元素 */
export function fetchUpdateUiElement(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 UI 自动化元素 */
export function fetchDeleteUiElement(ids: number[], permanent = false) {
  return request({
    data: ids,
    method: 'delete',
    params: { permanent },
    url: `${API_PATH}/delete`,
  })
}

/** 恢复回收站元素 */
export function fetchRestoreUiElement(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/restore/${id}` 
  })
}

/** 元素下拉选项 */
export function fetchUiElementOptions(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/options` 
  })
}

/** 元素页面树 */
export function fetchUiElementPageTree(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/page/tree` 
  })
}

/** 创建元素页面 */
export function fetchCreateUiElementPage(body: Record<string, unknown>) {
  return request({ 
    data: body, 
    method: 'post', 
    url: `${API_PATH}/page/create` 
  })
}

/** 更新元素页面 */
export function fetchUpdateUiElementPage(id: number, body: Record<string, unknown>) {
  return request({ 
    data: body, 
    method: 'put', 
    url: `${API_PATH}/page/update/${id}` 
  })
}

/** 删除元素页面 */
export function fetchDeleteUiElementPage(ids: number[]) {
  return request({ 
    data: ids, 
    method: 'delete', 
    url: `${API_PATH}/page/delete` 
  })
}

const UiAutoElementAPI = {
  listElement: fetchListUiElement,
  detailElement: fetchDetailUiElement,
  createElement: fetchCreateUiElement,
  updateElement: fetchUpdateUiElement,
  deleteElement: fetchDeleteUiElement,
  restoreElement: fetchRestoreUiElement,
  elementOptions: fetchUiElementOptions,
  pageTree: fetchUiElementPageTree,
  createPage: fetchCreateUiElementPage,
  updatePage: fetchUpdateUiElementPage,
  deletePage: fetchDeleteUiElementPage,
}

export default UiAutoElementAPI

export const listUiElementApi = fetchListUiElement
export const detailUiElementApi = fetchDetailUiElement
export const createUiElementApi = fetchCreateUiElement
export const updateUiElementApi = fetchUpdateUiElement
export const deleteUiElementApi = fetchDeleteUiElement
export const restoreUiElementApi = fetchRestoreUiElement
export const uiElementOptionsApi = fetchUiElementOptions
export const uiElementPageTreeApi = fetchUiElementPageTree
export const createUiElementPageApi = fetchCreateUiElementPage
export const updateUiElementPageApi = fetchUpdateUiElementPage
export const deleteUiElementPageApi = fetchDeleteUiElementPage
