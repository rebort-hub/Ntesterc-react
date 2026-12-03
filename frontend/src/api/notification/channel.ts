import { request } from '@/api/request'
import type { NotificationChannelPayload } from './types'
import { NOTIFICATION_BASE } from './constants'

const API_PATH = `${NOTIFICATION_BASE}/channel`

/** 通知渠道类型列表 */
export function fetchListNotificationChannelTypes() {
  return request({ method: 'get', url: `${API_PATH}/types` })
}

/** 通知渠道列表 */
export function fetchListNotificationChannel(params?: Record<string, unknown>) {
  return request({ method: 'get', params, url: `${API_PATH}/list` })
}

/** 通知渠道详情 */
export function fetchDetailNotificationChannel(id: number) {
  return request({ method: 'get', url: `${API_PATH}/detail/${id}` })
}

/** 创建通知渠道 */
export function fetchCreateNotificationChannel(data: NotificationChannelPayload) {
  return request({ data, method: 'post', url: `${API_PATH}/create` })
}

/** 更新通知渠道 */
export function fetchUpdateNotificationChannel(id: number, data: NotificationChannelPayload) {
  return request({ data, method: 'put', url: `${API_PATH}/update/${id}` })
}

/** 删除通知渠道 */
export function fetchDeleteNotificationChannel(ids: number[]) {
  return request({ data: ids, method: 'delete', url: `${API_PATH}/delete` })
}

/** 测试通知渠道 */
export function fetchTestNotificationChannel(id: number) {
  return request({ method: 'post', url: `${API_PATH}/test/${id}` })
}

const NotificationChannelAPI = {
  listTypes: fetchListNotificationChannelTypes,
  listChannel: fetchListNotificationChannel,
  detailChannel: fetchDetailNotificationChannel,
  createChannel: fetchCreateNotificationChannel,
  updateChannel: fetchUpdateNotificationChannel,
  deleteChannel: fetchDeleteNotificationChannel,
  testChannel: fetchTestNotificationChannel,
}

export default NotificationChannelAPI

export const listNotificationChannelTypesApi = fetchListNotificationChannelTypes
export const listNotificationChannelApi = fetchListNotificationChannel
export const detailNotificationChannelApi = fetchDetailNotificationChannel
export const createNotificationChannelApi = fetchCreateNotificationChannel
export const updateNotificationChannelApi = fetchUpdateNotificationChannel
export const deleteNotificationChannelApi = fetchDeleteNotificationChannel
export const testNotificationChannelApi = fetchTestNotificationChannel
