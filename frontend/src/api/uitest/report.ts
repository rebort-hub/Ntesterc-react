import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import type { UiReportSummary, UiReportSummaryQuery } from './types'
import { UI_AUTOMATION_BASE } from './constants'

const API_PATH = `${UI_AUTOMATION_BASE}/report`
const crud = createFlatCrudMethods(API_PATH)

/** UI 自动化报告列表 */
export function fetchListUiReport(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** UI 自动化报告详情 */
export function fetchDetailUiReport(id: number) {
  return crud.detail(id)
}

/** 创建 UI 自动化报告 */
export function fetchCreateUiReport(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 UI 自动化报告 */
export function fetchUpdateUiReport(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 UI 自动化报告 */
export function fetchDeleteUiReport(ids: number[]) {
  return crud.delete(ids)
}

/** UI 自动化报告汇总 */
export function fetchUiReportSummary(query: UiReportSummaryQuery) {
  return request<UiReportSummary>({
    method: 'get',
    url: `${API_PATH}/summary`,
    params: {
      project_id: query.projectId,
      report_status: query.reportStatus || undefined,
      title: query.title || undefined,
      created_time: query.createdTime,
    },
  })
}

const UiAutoReportAPI = {
  listReport: fetchListUiReport,
  detailReport: fetchDetailUiReport,
  createReport: fetchCreateUiReport,
  updateReport: fetchUpdateUiReport,
  deleteReport: fetchDeleteUiReport,
  reportSummary: fetchUiReportSummary,
}

export default UiAutoReportAPI

export const listUiReportApi = fetchListUiReport
export const detailUiReportApi = fetchDetailUiReport
export const createUiReportApi = fetchCreateUiReport
export const updateUiReportApi = fetchUpdateUiReport
export const deleteUiReportApi = fetchDeleteUiReport
export const uiReportSummaryApi = fetchUiReportSummary
