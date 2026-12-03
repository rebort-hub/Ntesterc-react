import { request } from '@/api/request'
import { UI_AUTOMATION_BASE } from './constants'

const API_PATH = `${UI_AUTOMATION_BASE}/browser-remote`

export interface UiBrowserRemoteItem {
  id: number
  project_id?: number | null
  name: string
  endpoint_url: string
  endpoint_kind: string
  is_active: boolean
  last_check_status?: string | null
  last_check_message?: string | null
  description?: string
  created_time?: string
  updated_time?: string
}

export interface UiBrowserRemotePayload {
  project_id?: number | null
  name: string
  endpoint_url: string
  endpoint_kind: string
  is_active?: boolean
  description?: string | null
}

export function fetchUiBrowserRemotes(params?: { projectId?: number; keyword?: string }) {
  return request<{ items: UiBrowserRemoteItem[]; total: number }>({
    method: 'get',
    url: `${API_PATH}/list`,
    params: {
      project_id: params?.projectId,
      keyword: params?.keyword ?? '',
    },
  })
}

export function createUiBrowserRemote(data: UiBrowserRemotePayload) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/create`, 
    data 
  })
}

export function updateUiBrowserRemote(id: number, data: UiBrowserRemotePayload) {
  return request({ 
    method: 'put', 
    url: `${API_PATH}/update/${id}`, 
    data 
  })
}

export function deleteUiBrowserRemote(id: number) {
  return request({ 
    method: 'delete', 
    url: `${API_PATH}/delete/${id}` 
  })
}

export function checkUiBrowserRemote(data: { endpoint_url: string; endpoint_kind: string }) {
  return request<{ ok: boolean; status: string; message: string }>({
    method: 'post',
    url: `${API_PATH}/check`,
    data,
  })
}

export function checkPersistUiBrowserRemote(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/check/${id}`, 
    data: {} 
  })
}

const UiAutoBrowserRemoteAPI = {
  list: fetchUiBrowserRemotes,
  create: createUiBrowserRemote,
  update: updateUiBrowserRemote,
  delete: deleteUiBrowserRemote,
  check: checkUiBrowserRemote,
  checkPersist: checkPersistUiBrowserRemote,
}

export default UiAutoBrowserRemoteAPI
