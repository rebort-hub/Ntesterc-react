import { request } from '@/api/request'
import { APP_AUTOMATION_BASE } from './constants'

const DEVICE_PATH = `${APP_AUTOMATION_BASE}/device`

export interface AppDevicePackageItem {
  packageName: string
  label: string
}

export interface AppDeviceScreenshotResult {
  image: string
  format?: string
}

export interface AppDeviceExecResult {
  stdout?: string
  stderr?: string
  exitCode?: number
  error?: string
}

export interface AppDevicePerfSample {
  ok?: boolean
  packageName?: string
  pssKb?: number | null
  cpuPercent?: number | null
  rawMeminfo?: string
  error?: string
}

export function fetchAppDeviceScreenshot(deviceId: number) {
  return request<AppDeviceScreenshotResult>({
    method: 'get',
    url: `${DEVICE_PATH}/${deviceId}/screenshot`,
  })
}

export function fetchAppDeviceApps(deviceId: number) {
  return request<{ apps: AppDevicePackageItem[] }>({
    method: 'get',
    url: `${DEVICE_PATH}/${deviceId}/apps`,
  })
}

export function launchAppDevicePackage(deviceId: number, packageName: string) {
  return request({
    method: 'post',
    url: `${DEVICE_PATH}/${deviceId}/apps/launch`,
    data: { packageName },
  })
}

export function installAppDevicePackage(deviceId: number, file: File) {
  const form = new FormData()
  form.append('file', file)
  return request<{ ok?: boolean; message?: string; output?: string }>({
    method: 'post',
    url: `${DEVICE_PATH}/${deviceId}/apps/install`,
    data: form,
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export function execAppDeviceShell(deviceId: number, command: string, timeoutMs = 15000) {
  return request<AppDeviceExecResult>({
    method: 'post',
    url: `${DEVICE_PATH}/${deviceId}/shell`,
    data: { command, timeoutMs },
  })
}

export function execAppDeviceAdb(deviceId: number, args: string[], timeoutMs = 15000) {
  return request<AppDeviceExecResult>({
    method: 'post',
    url: `${DEVICE_PATH}/${deviceId}/adb`,
    data: { args, timeoutMs },
  })
}

export function sampleAppDevicePerformance(deviceId: number, packageName?: string) {
  return request<AppDevicePerfSample>({
    method: 'post',
    url: `${DEVICE_PATH}/${deviceId}/performance/sample`,
    data: { packageName: packageName || undefined },
  })
}

export function startAppDeviceLogcat(deviceId: number) {
  return request<{ running?: boolean }>({
    method: 'post',
    url: `${DEVICE_PATH}/${deviceId}/logcat/start`,
  })
}

export function stopAppDeviceLogcat(deviceId: number) {
  return request<{ running?: boolean }>({
    method: 'post',
    url: `${DEVICE_PATH}/${deviceId}/logcat/stop`,
  })
}

export function fetchAppDeviceLogcatLines(deviceId: number, offset = 0) {
  return request<{ lines: string[]; total: number; offset: number }>({
    method: 'get',
    url: `${DEVICE_PATH}/${deviceId}/logcat/lines`,
    params: { offset },
  })
}

const AppDeviceCloudAPI = {
  screenshot: fetchAppDeviceScreenshot,
  listApps: fetchAppDeviceApps,
  launchApp: launchAppDevicePackage,
  installApp: installAppDevicePackage,
  shell: execAppDeviceShell,
  adb: execAppDeviceAdb,
  perfSample: sampleAppDevicePerformance,
  logcatStart: startAppDeviceLogcat,
  logcatStop: stopAppDeviceLogcat,
  logcatLines: fetchAppDeviceLogcatLines,
}

export default AppDeviceCloudAPI
