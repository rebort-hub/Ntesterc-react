import { request } from '@/api/request'
import { NOTIFICATION_BASE } from './constants'

const API_PATH = `${NOTIFICATION_BASE}/center`

/** 通知中心概览 */
export function fetchNotificationCenterOverview() {
  return request({ method: 'get', url: `${API_PATH}/overview` })
}

const NotificationCenterAPI = {
  overview: fetchNotificationCenterOverview,
}

export default NotificationCenterAPI

export const notificationCenterOverviewApi = fetchNotificationCenterOverview
