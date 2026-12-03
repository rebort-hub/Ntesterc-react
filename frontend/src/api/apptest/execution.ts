import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { APP_AUTOMATION_BASE } from './constants'

const API_PATH = `${APP_AUTOMATION_BASE}/execution`
const crud = createFlatCrudMethods(API_PATH)

/** App 自动化执行记录列表 */
export function fetchListAppExecution(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** App 自动化执行记录详情 */
export function fetchDetailAppExecution(id: number) {
  return crud.detail(id)
}

/** 创建 App 自动化执行记录 */
export function fetchCreateAppExecution(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 App 自动化执行记录 */
export function fetchUpdateAppExecution(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 App 自动化执行记录*/
export function fetchDeleteAppExecution(ids: number[], permanent = false) {
  return request({
    data: ids,
    method: 'delete',
    params: { permanent },
    url: `${API_PATH}/delete`,
  })
}

/** 从回收站恢复执行记录 */
export function fetchRestoreAppExecution(id: number) {
  return request({
    method: 'post',
    url: `${API_PATH}/restore/${id}`,
  })
}

/** 运行 App 自动化用例 */
export function fetchRunAppExecution(data: {
  project_id: number
  case_id: number
  device_id: number
  name?: string
  flow_data?: string
  execution_engine?: string
}) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/run` 
  })
}

const AppAutoExecutionAPI = {
  listExecution: fetchListAppExecution,
  detailExecution: fetchDetailAppExecution,
  createExecution: fetchCreateAppExecution,
  updateExecution: fetchUpdateAppExecution,
  deleteExecution: fetchDeleteAppExecution,
  restoreExecution: fetchRestoreAppExecution,
  run: fetchRunAppExecution,
}

export default AppAutoExecutionAPI

export const listAppExecutionApi = fetchListAppExecution
export const detailAppExecutionApi = fetchDetailAppExecution
export const createAppExecutionApi = fetchCreateAppExecution
export const updateAppExecutionApi = fetchUpdateAppExecution
export const deleteAppExecutionApi = fetchDeleteAppExecution
export const restoreAppExecutionApi = fetchRestoreAppExecution
export const runAppExecutionApi = fetchRunAppExecution
