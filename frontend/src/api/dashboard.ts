import { request } from '@/api/request'

export interface DashboardNameValueItem {
  name: string
  value: number
}

export interface LoginStatisticsOut {
  osDistribution: DashboardNameValueItem[]
  browserDistribution: DashboardNameValueItem[]
  locationDistribution: DashboardNameValueItem[]
}

/** 登录统计*/
export function fetchGetLoginStatistics() {
  return request<LoginStatisticsOut>({
    method: 'get',
    url: '/system/dashboard/login-statistics',
  })
}

/** 仪表盘统计 */
export function fetchGetDashboardStats() {
  return request({
    method: 'get',
    url: '/dashboard/stats',
  })
}

/** 最近订单 */
export function fetchGetRecentOrders(params?: Record<string, unknown>) {
  return request({
    method: 'get',
    url: '/dashboard/orders',
    params,
  })
}

/** 公告列表 */
export function fetchGetAnnouncements() {
  return request({
    method: 'get',
    url: '/dashboard/announcements',
  })
}

export const getLoginStatisticsApi = fetchGetLoginStatistics
export const getDashboardStatsApi = fetchGetDashboardStats
export const getRecentOrdersApi = fetchGetRecentOrders
export const getAnnouncementsApi = fetchGetAnnouncements
