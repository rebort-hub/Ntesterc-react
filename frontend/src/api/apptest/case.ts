import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { APP_AUTOMATION_BASE } from './constants'

const API_PATH = `${APP_AUTOMATION_BASE}/case`
const crud = createFlatCrudMethods(API_PATH)

/** App 自动化用例列表 */
export function fetchListAppCase(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** App 自动化用例详情 */
export function fetchDetailAppCase(id: number) {
  return crud.detail(id)
}

/** 创建 App 自动化用例 */
export function fetchCreateAppCase(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 App 自动化用例 */
export function fetchUpdateAppCase(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 App 自动化用例 */
export function fetchDeleteAppCase(ids: number[]) {
  return crud.delete(ids)
}

/** 更新 App 用例编排 */
export function fetchUpdateAppCaseFlow(id: number, data: { flow_data: string; case_status?: string }) {
  return request({
    method: 'put',
    url: `${API_PATH}/flow/${id}`,
    data,
  })
}

const AppAutoCaseAPI = {
  listCase: fetchListAppCase,
  detailCase: fetchDetailAppCase,
  createCase: fetchCreateAppCase,
  updateCase: fetchUpdateAppCase,
  deleteCase: fetchDeleteAppCase,
  updateCaseFlow: fetchUpdateAppCaseFlow,
}

export default AppAutoCaseAPI

export const listAppCaseApi = fetchListAppCase
export const detailAppCaseApi = fetchDetailAppCase
export const createAppCaseApi = fetchCreateAppCase
export const updateAppCaseApi = fetchUpdateAppCase
export const deleteAppCaseApi = fetchDeleteAppCase
