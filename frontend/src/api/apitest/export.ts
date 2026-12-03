import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'
import type { ApiAutoExportFormat } from './types'

const API_PATH = `${API_AUTOMATION_BASE}/export`

/** 导出项目 */
export function fetchExportApiAutoProject(projectId: number, format: ApiAutoExportFormat, baseUrl?: string) {
  return request({
    method: 'get',
    params: {
      format,
      project_id: projectId,
      ...(baseUrl ? { base_url: baseUrl } : {}),
    },
    url: `${API_PATH}/project`,
  })
}

const ApiAutoExportAPI = {
  exportProject: fetchExportApiAutoProject,
}

export default ApiAutoExportAPI

export const exportApiAutoProjectApi = fetchExportApiAutoProject
