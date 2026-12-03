import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { APP_AUTOMATION_BASE } from './constants'

const API_PATH = `${APP_AUTOMATION_BASE}/report`
const crud = createFlatCrudMethods(API_PATH)

/** App 自动化报告列表 */
export function fetchListAppReport(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** App 自动化报告详情 */
export function fetchDetailAppReport(id: number) {
  return crud.detail(id)
}

/** 创建 App 自动化报告 */
export function fetchCreateAppReport(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 App 自动化报告 */
export function fetchUpdateAppReport(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 App 自动化报告 */
export function fetchDeleteAppReport(ids: number[]) {
  return crud.delete(ids)
}

/** 测试报告概览统计 */
export function fetchAppReportDashboard(projectId: number) {
  return request({
    method: 'get',
    url: `${API_PATH}/dashboard`,
    params: { project_id: projectId },
  })
}

/** 生成 App 自动化报告 */
export function fetchGenerateAppReport(data: { project_id: number; execution_id: number; title?: string }) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/generate` 
  })
}

const AppAutoReportAPI = {
  listReport: fetchListAppReport,
  detailReport: fetchDetailAppReport,
  createReport: fetchCreateAppReport,
  updateReport: fetchUpdateAppReport,
  deleteReport: fetchDeleteAppReport,
  generate: fetchGenerateAppReport,
  dashboard: fetchAppReportDashboard,
}

export default AppAutoReportAPI

export const listAppReportApi = fetchListAppReport
export const detailAppReportApi = fetchDetailAppReport
export const createAppReportApi = fetchCreateAppReport
export const updateAppReportApi = fetchUpdateAppReport
export const deleteAppReportApi = fetchDeleteAppReport
export const generateAppReportApi = fetchGenerateAppReport
