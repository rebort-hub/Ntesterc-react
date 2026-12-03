import { request } from '@/api/request'
import type { NotificationSendPayload } from './types'
import { NOTIFICATION_BASE } from './constants'

const API_PATH = `${NOTIFICATION_BASE}/dispatch`

/** 发送通知 */
export function fetchSendNotification(data: NotificationSendPayload) {
  return request({ data, method: 'post', url: `${API_PATH}/send` })
}

const NotificationDispatchAPI = {
  send: fetchSendNotification,
}

export default NotificationDispatchAPI

export const sendNotificationApi = fetchSendNotification
