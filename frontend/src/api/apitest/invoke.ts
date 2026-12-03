import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/invoke`

/** 轮换调用令牌 */
export function fetchRotateApiAutoInvokeToken(projectId: number) {
  return request({ 
    data: null, 
    method: 'post', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/token/rotate` 
  })
}

const ApiAutoInvokeAPI = {
  rotateToken: fetchRotateApiAutoInvokeToken,
}

export default ApiAutoInvokeAPI

export const rotateApiAutoInvokeTokenApi = fetchRotateApiAutoInvokeToken
