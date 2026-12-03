import { request } from '@/api/request'
import { NOTIFICATION_BASE } from './constants'

const API_PATH = `${NOTIFICATION_BASE}/record`

/** 通知记录列表 */
export function fetchListNotificationRecord(params?: Record<string, unknown>) {
  return request({ method: 'get', params, url: `${API_PATH}/list` })
}

/** 通知记录详情 */
export function fetchDetailNotificationRecord(id: number) {
  return request({ method: 'get', url: `${API_PATH}/detail/${id}` })
}

/** 删除通知记录 */
export function fetchDeleteNotificationRecord(ids: number[]) {
  return request({ data: ids, method: 'delete', url: `${API_PATH}/delete` })
}

const NotificationRecordAPI = {
  listRecord: fetchListNotificationRecord,
  detailRecord: fetchDetailNotificationRecord,
  deleteRecord: fetchDeleteNotificationRecord,
}

export default NotificationRecordAPI

export const listNotificationRecordApi = fetchListNotificationRecord
export const detailNotificationRecordApi = fetchDetailNotificationRecord
export const deleteNotificationRecordApi = fetchDeleteNotificationRecord
