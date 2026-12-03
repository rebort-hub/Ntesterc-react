import { request } from '@/api/request'
import type {
  UiRecorderEmbedStartPayload,
  UiRecorderEmbedStopPayload,
  UiRecorderImportPayload,
  UiRecorderImportScriptPayload,
  UiRecorderSessionPayload,
} from './types'
import { UI_AUTOMATION_BASE } from './constants'

const API_PATH = `${UI_AUTOMATION_BASE}/recorder`

/** 创建录制会话 */
export function fetchCreateUiRecorderSession(data: UiRecorderSessionPayload) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/session/create` 
  })
}

/** 录制会话列表 */
export function fetchListUiRecorderSessions(projectId: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/session/list`, 
    params: { project_id: projectId } 
  })
}

/** 录制步骤列表 */
export function fetchListUiRecorderSteps(sessionKey: string) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/session/${sessionKey}/steps` 
  })
}

/** 关闭录制会话 */
export function fetchCloseUiRecorderSession(sessionKey: string) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/session/${sessionKey}/close`, 
    data: {} 
  })
}

/** 删除录制会话 */
export function fetchDeleteUiRecorderSession(sessionKey: string) {
  return request({ 
    method: 'delete', 
    url: `${API_PATH}/session/${sessionKey}` 
  })
}

/** 导入录制步骤为用例 */
export function fetchImportUiRecorderSteps(sessionKey: string, data: UiRecorderImportPayload) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/session/${sessionKey}/import` 
  })
}

/** Playwright codegen 预设 */
export function fetchListCodegenPresets() {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/codegen/presets` 
  })
}

/** 预览解析 codegen 脚本 */
export function fetchParseCodegenScript(script: string) {
  return request({ 
    data: { script }, 
    method: 'post', 
    url: `${API_PATH}/codegen/parse` 
  })
}

/** 生成 codegen CLI 命令 */
export function fetchBuildCodegenCommand(params: {
  url?: string
  target?: string
  output_file?: string
}) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/codegen/command`, 
    params 
  })
}

/** 将 codegen 脚本导入录制会话 */
export function fetchImportCodegenScript(sessionKey: string, data: UiRecorderImportScriptPayload) {
  return request({
    data,
    method: 'post',
    url: `${API_PATH}/session/${sessionKey}/import-script`,
  })
}

/** 启动服务端/Agent 嵌入式录制 */
export function fetchStartEmbedRecording(sessionKey: string, data: UiRecorderEmbedStartPayload) {
  return request({
    data,
    method: 'post',
    url: `${API_PATH}/session/${sessionKey}/embed/start`,
    skipErrorToast: true,
  })
}

/** 轮询嵌入式录制 */
export function fetchPollEmbedRecording(sessionKey: string) {
  return request({
    data: {},
    method: 'post',
    url: `${API_PATH}/session/${sessionKey}/embed/poll`,
  })
}

/** 停止嵌入式录制 */
export function fetchCaptureEmbedElements(sessionKey: string, limit = 200) {
  return request({
    data: {},
    method: 'post',
    url: `${API_PATH}/session/${sessionKey}/embed/capture-elements`,
    params: { limit },
  })
}

export function fetchStopEmbedRecording(sessionKey: string, data: UiRecorderEmbedStopPayload = {}) {
  return request({
    data,
    method: 'post',
    url: `${API_PATH}/session/${sessionKey}/embed/stop`,
  })
}

/** 嵌入式浏览器*/
export function fetchEmbedBrowser(
  sessionKey: string,
  data: {
    action: 'state' | 'back' | 'forward' | 'reload' | 'navigate' | 'switch_tab' | 'close_tab'
    url?: string
    index?: number
  },
) {
  return request({
    data,
    method: 'post',
    url: `${API_PATH}/session/${sessionKey}/embed/browser`,
  })
}

/** 实时画面坐标*/
export function fetchEmbedPointer(
  sessionKey: string,
  data: {
    action: 'click' | 'pick'
    x: number
    y: number
    viewport_width?: number
    viewport_height?: number
  },
) {
  return request({
    data,
    method: 'post',
    url: `${API_PATH}/session/${sessionKey}/embed/pointer`,
  })
}

/** 手动追加录制步骤 */
export function fetchPushUiRecorderSteps(
  sessionKey: string,
  steps: Array<{
    action: string
    selector?: Record<string, unknown>
    value?: string | null
    page_url?: string | null
    meta?: Record<string, unknown>
  }>,
) {
  return request({
    data: { steps },
    method: 'post',
    url: `${API_PATH}/session/${sessionKey}/steps/push`,
  })
}

/** 更新录制步骤 */
export function fetchUpdateUiRecorderStep(
  sessionKey: string,
  stepId: number,
  data: { action?: string; selector?: Record<string, unknown>; value?: string | null },
) {
  return request({
    data,
    method: 'patch',
    url: `${API_PATH}/session/${sessionKey}/steps/${stepId}`,
  })
}

/** 删除单条录制步骤 */
export function fetchDeleteUiRecorderStep(sessionKey: string, stepId: number) {
  return request({
    method: 'delete',
    url: `${API_PATH}/session/${sessionKey}/steps/${stepId}`,
  })
}

/** 清空会话下全部录制步骤 */
export function fetchClearUiRecorderSteps(sessionKey: string) {
  return request({
    method: 'delete',
    url: `${API_PATH}/session/${sessionKey}/steps`,
  })
}

/** 导出为编排草稿（不创建用例） */
export function fetchExportRecorderFlow(sessionKey: string) {
  return request({
    data: {},
    method: 'post',
    url: `${API_PATH}/session/${sessionKey}/export-flow`,
  })
}

/** 开始步骤调试 */
export function fetchStartRecorderDebug(sessionKey: string, data: { url?: string | null } = {}) {
  return request({
    data,
    method: 'post',
    url: `${API_PATH}/session/${sessionKey}/debug/start`,
  })
}

/** 单步执行 */
export function fetchExecuteRecorderDebugStep(sessionKey: string, stepId: number) {
  return request({
    data: { step_id: stepId },
    method: 'post',
    url: `${API_PATH}/session/${sessionKey}/debug/execute`,
  })
}

/** 停止调试 */
export function fetchStopRecorderDebug(sessionKey: string) {
  return request({
    data: {},
    method: 'post',
    url: `${API_PATH}/session/${sessionKey}/debug/stop`,
  })
}

/** 重置调试 */
export function fetchResetRecorderDebug(sessionKey: string) {
  return request({
    data: {},
    method: 'post',
    url: `${API_PATH}/session/${sessionKey}/debug/reset`,
  })
}

const UiAutoRecorderAPI = {
  createSession: fetchCreateUiRecorderSession,
  listSessions: fetchListUiRecorderSessions,
  listSteps: fetchListUiRecorderSteps,
  closeSession: fetchCloseUiRecorderSession,
  deleteSession: fetchDeleteUiRecorderSession,
  importSteps: fetchImportUiRecorderSteps,
  listCodegenPresets: fetchListCodegenPresets,
  parseCodegenScript: fetchParseCodegenScript,
  buildCodegenCommand: fetchBuildCodegenCommand,
  importCodegenScript: fetchImportCodegenScript,
  startEmbedRecording: fetchStartEmbedRecording,
  pollEmbedRecording: fetchPollEmbedRecording,
  stopEmbedRecording: fetchStopEmbedRecording,
  captureEmbedElements: fetchCaptureEmbedElements,
  embedBrowser: fetchEmbedBrowser,
  embedPointer: fetchEmbedPointer,
  pushSteps: fetchPushUiRecorderSteps,
  updateStep: fetchUpdateUiRecorderStep,
  deleteStep: fetchDeleteUiRecorderStep,
  clearSteps: fetchClearUiRecorderSteps,
  exportFlow: fetchExportRecorderFlow,
  debugStart: fetchStartRecorderDebug,
  debugExecuteStep: fetchExecuteRecorderDebugStep,
  debugStop: fetchStopRecorderDebug,
  debugReset: fetchResetRecorderDebug,
}

export default UiAutoRecorderAPI

export const createUiRecorderSessionApi = fetchCreateUiRecorderSession
export const listUiRecorderSessionsApi = fetchListUiRecorderSessions
export const listUiRecorderStepsApi = fetchListUiRecorderSteps
export const closeUiRecorderSessionApi = fetchCloseUiRecorderSession
export const deleteUiRecorderSessionApi = fetchDeleteUiRecorderSession
export const importUiRecorderStepsApi = fetchImportUiRecorderSteps
export const listCodegenPresetsApi = fetchListCodegenPresets
export const parseCodegenScriptApi = fetchParseCodegenScript
export const buildCodegenCommandApi = fetchBuildCodegenCommand
export const importCodegenScriptApi = fetchImportCodegenScript
export const startEmbedRecordingApi = fetchStartEmbedRecording
export const pollEmbedRecordingApi = fetchPollEmbedRecording
export const stopEmbedRecordingApi = fetchStopEmbedRecording
