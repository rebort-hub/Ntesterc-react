import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'
import type { ApiAutoRunReportComparePayload } from './types'

const API_PATH = `${API_AUTOMATION_BASE}/report`

/** 正式报告列表 */
export function fetchListApiAutoRunReport(
  projectId: number,
  params?: { report_type?: string; execution_id?: number },
) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId, ...params }, 
    url: `${API_PATH}/list` 
  })
}

/** 正式报告详情 */
export function fetchDetailApiAutoRunReport(id: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/detail/${id}` 
  })
}

/** 正式报告 HTML */
export function fetchHtmlApiAutoRunReport(id: number) {
  return request({
    method: 'get',
    responseType: 'text',
    url: `${API_PATH}/html/${id}`,
  })
}

/** 对比正式报告 */
export function fetchCompareApiAutoRunReport(data: ApiAutoRunReportComparePayload) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/compare` 
  })
}

/** 删除正式报告 */
export function fetchDeleteApiAutoRunReport(ids: number[]) {
  return request({ 
    data: ids, 
    method: 'delete', 
    url: `${API_PATH}/delete` 
  })
}

const ApiAutoRunReportAPI = {
  listRunReport: fetchListApiAutoRunReport,
  detailRunReport: fetchDetailApiAutoRunReport,
  htmlRunReport: fetchHtmlApiAutoRunReport,
  compareRunReport: fetchCompareApiAutoRunReport,
  deleteRunReport: fetchDeleteApiAutoRunReport,
}

export default ApiAutoRunReportAPI

export const listApiAutoRunReportApi = fetchListApiAutoRunReport
export const detailApiAutoRunReportApi = fetchDetailApiAutoRunReport
export const htmlApiAutoRunReportApi = fetchHtmlApiAutoRunReport
export const compareApiAutoRunReportApi = fetchCompareApiAutoRunReport
export const deleteApiAutoRunReportApi = fetchDeleteApiAutoRunReport
