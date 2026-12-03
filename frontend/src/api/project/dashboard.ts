import { request } from '@/api/request'

const API_PATH = '/project/dashboard'

/** 项目工作台*/
export function getProjectDashboardOverviewApi(trendDays = 7) {
  return request<Api.ProjectModule.DashboardOverview>({
    method: 'get',
    url: `${API_PATH}/overview`,
    params: { trend_days: trendDays },
  })
}
