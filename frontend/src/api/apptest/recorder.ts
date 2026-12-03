import { request } from '@/api/request'
import type {
  AppRecorderCapturePayload,
  AppRecorderDebugExecutePayload,
  AppRecorderImportPayload,
  AppRecorderReorderPayload,
  AppRecorderSessionPatchPayload,
  AppRecorderSessionPayload,
  AppRecorderStepBatchPayload,
  AppRecorderStepUpdatePayload,
} from './types'
import { APP_AUTOMATION_BASE } from './constants'

const API_PATH = `${APP_AUTOMATION_BASE}/recorder`

/** 创建录制会话 */
export function fetchCreateAppRecorderSession(data: AppRecorderSessionPayload) {
  return request({ data, method: 'post', url: `${API_PATH}/session/create` })
}

/** 录制会话列表 */
export function fetchListAppRecorderSessions(projectId: number) {
  return request({ method: 'get', url: `${API_PATH}/session/list`, params: { project_id: projectId } })
}

/** 录制步骤列表 */
export function fetchListAppRecorderSteps(sessionKey: string) {
  return request({ method: 'get', url: `${API_PATH}/session/${sessionKey}/steps` })
}

/** 手动追加步骤 */
export function fetchPushAppRecorderSteps(sessionKey: string, data: AppRecorderStepBatchPayload) {
  return request({ data, method: 'post', url: `${API_PATH}/session/${sessionKey}/steps/push` })
}

/** 更新录制步骤 */
export function fetchUpdateAppRecorderStep(
  sessionKey: string,
  stepId: number,
  data: AppRecorderStepUpdatePayload,
) {
  return request({ data, method: 'patch', url: `${API_PATH}/session/${sessionKey}/steps/${stepId}` })
}

/** 删除录制步骤 */
export function fetchDeleteAppRecorderStep(sessionKey: string, stepId: number) {
  return request({ method: 'delete', url: `${API_PATH}/session/${sessionKey}/steps/${stepId}` })
}

/** 清空录制步骤 */
export function fetchClearAppRecorderSteps(sessionKey: string) {
  return request({ method: 'delete', url: `${API_PATH}/session/${sessionKey}/steps` })
}

/** 开始录制 */
export function fetchStartAppRecording(sessionKey: string) {
  return request({ data: {}, method: 'post', url: `${API_PATH}/session/${sessionKey}/record/start` })
}

/** 停止录制 */
export function fetchStopAppRecording(sessionKey: string) {
  return request({ data: {}, method: 'post', url: `${API_PATH}/session/${sessionKey}/record/stop` })
}

/** 采集云真机操控事件 */
export function fetchCaptureAppRecorderEvent(sessionKey: string, data: AppRecorderCapturePayload) {
  return request({ data, method: 'post', url: `${API_PATH}/session/${sessionKey}/capture` })
}

/** 关闭录制会话 */
export function fetchCloseAppRecorderSession(sessionKey: string) {
  return request({ data: {}, method: 'post', url: `${API_PATH}/session/${sessionKey}/close` })
}

/** 删除录制会话 */
export function fetchDeleteAppRecorderSession(sessionKey: string) {
  return request({ method: 'delete', url: `${API_PATH}/session/${sessionKey}` })
}

/** 导出编排草稿 */
export function fetchExportAppRecorderFlow(sessionKey: string) {
  return request({ data: {}, method: 'post', url: `${API_PATH}/session/${sessionKey}/export-flow` })
}

/** 导入为用例 */
export function fetchImportAppRecorderSteps(sessionKey: string, data: AppRecorderImportPayload) {
  return request({ data, method: 'post', url: `${API_PATH}/session/${sessionKey}/import` })
}

/** 更新会话元数据（标签、包名、设备） */
export function fetchPatchAppRecorderSession(sessionKey: string, data: AppRecorderSessionPatchPayload) {
  return request({ data, method: 'patch', url: `${API_PATH}/session/${sessionKey}` })
}

/** 重排步骤顺序 */
export function fetchReorderAppRecorderSteps(sessionKey: string, data: AppRecorderReorderPayload) {
  return request({ data, method: 'put', url: `${API_PATH}/session/${sessionKey}/steps/reorder` })
}

/** 单步调试执行 */
export function fetchDebugExecuteAppRecorderStep(sessionKey: string, data: AppRecorderDebugExecutePayload) {
  return request({ data, method: 'post', url: `${API_PATH}/session/${sessionKey}/debug/execute` })
}

/** 设备控件树列表 */
export function fetchListAppDeviceElements(deviceId: number, limit = 200) {
  return request({ method: 'get', url: `${API_PATH}/device/${deviceId}/elements`, params: { limit } })
}

/** 按坐标拾取控件 */
export function fetchPickAppDeviceElement(deviceId: number, x: number, y: number) {
  return request({ method: 'get', url: `${API_PATH}/device/${deviceId}/pick`, params: { x, y } })
}

const AppAutoRecorderAPI = {
  createSession: fetchCreateAppRecorderSession,
  listSessions: fetchListAppRecorderSessions,
  listSteps: fetchListAppRecorderSteps,
  pushSteps: fetchPushAppRecorderSteps,
  updateStep: fetchUpdateAppRecorderStep,
  deleteStep: fetchDeleteAppRecorderStep,
  clearSteps: fetchClearAppRecorderSteps,
  startRecording: fetchStartAppRecording,
  stopRecording: fetchStopAppRecording,
  captureEvent: fetchCaptureAppRecorderEvent,
  closeSession: fetchCloseAppRecorderSession,
  deleteSession: fetchDeleteAppRecorderSession,
  exportFlow: fetchExportAppRecorderFlow,
  importAsCase: fetchImportAppRecorderSteps,
  patchSession: fetchPatchAppRecorderSession,
  reorderSteps: fetchReorderAppRecorderSteps,
  debugExecuteStep: fetchDebugExecuteAppRecorderStep,
  listDeviceElements: fetchListAppDeviceElements,
  pickDeviceElement: fetchPickAppDeviceElement,
}

export default AppAutoRecorderAPI
