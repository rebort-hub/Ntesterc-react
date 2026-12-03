import { request } from '@/api/request'
import { APP_AUTOMATION_BASE } from './constants'
import type {
  AppAgentPairTokenResult,
  AppDeviceAgentItem,
  AppDeviceControlAction,
} from './types'

const AGENT_PATH = `${APP_AUTOMATION_BASE}/agent`
const DEVICE_PATH = `${APP_AUTOMATION_BASE}/device`

export function createAppAgentPairToken(data: {
  projectId: number
  ttlSeconds?: number
  serverUrl?: string
}) {
  return request<AppAgentPairTokenResult>({
    method: 'post',
    url: `${AGENT_PATH}/pair-token`,
    data: {
      projectId: data.projectId,
      ttlSeconds: data.ttlSeconds ?? 900,
      serverUrl: data.serverUrl?.trim() || undefined,
    },
  })
}

export function fetchAppAgentList() {
  return request<AppDeviceAgentItem[]>({
    method: 'get',
    url: `${AGENT_PATH}/list`,
  })
}

export function deleteAppAgent(id: number | string) {
  return request({
    method: 'delete',
    url: `${AGENT_PATH}/${id}`,
  })
}

export function acquireAppDeviceSession(
  deviceId: number,
  data?: { mode?: 'control' | 'view'; ttlSeconds?: number },
) {
  return request({
    method: 'post',
    url: `${DEVICE_PATH}/${deviceId}/session/acquire`,
    data: {
      mode: data?.mode ?? 'control',
      ttlSeconds: data?.ttlSeconds,
    },
  })
}

export function releaseAppDeviceSession(deviceId: number) {
  return request({
    method: 'delete',
    url: `${DEVICE_PATH}/${deviceId}/session`,
    skipErrorToast: true,
  })
}

export function sendAppDeviceControl(deviceId: number, action: AppDeviceControlAction) {
  return request({
    method: 'post',
    url: `${DEVICE_PATH}/${deviceId}/control`,
    data: action,
  })
}

export interface AppGroupControlResult {
  total?: number
  success?: number
  results?: Array<{ deviceId: number; ok: boolean; error?: string }>
}

export function broadcastAppGroupControl(data: {
  deviceIds: number[]
  control: AppDeviceControlAction
}) {
  return request<AppGroupControlResult>({
    method: 'post',
    url: `${DEVICE_PATH}/group-control/broadcast`,
    data,
  })
}

const AppAutoAgentAPI = {
  createPairToken: createAppAgentPairToken,
  listAgents: fetchAppAgentList,
  deleteAgent: deleteAppAgent,
  acquireSession: acquireAppDeviceSession,
  releaseSession: releaseAppDeviceSession,
  sendControl: sendAppDeviceControl,
  broadcastGroupControl: broadcastAppGroupControl,
}

export default AppAutoAgentAPI
