/** APP 自动化插件 API 前缀 */
export const APP_AUTOMATION_BASE = '/apptest'


export const APP_AUTOMATION_LIST_PAGE_SIZE = 100

export const APP_PLATFORMS = [
  { value: 'android', label: 'Android (ADB)', driver: 'adb' },
  { value: 'ios', label: 'iOS (WDA)', driver: 'wda' },
  { value: 'harmonyos', label: 'HarmonyOS (HDC)', driver: 'hdc' },
] as const

export type AppPlatform = (typeof APP_PLATFORMS)[number]['value']

export const APP_CASE_STATUS = [
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'active' },
  { label: '归档', value: 'archived' },
] as const

export const APP_CONNECTION_STATUS = [
  { label: '离线', value: 'offline' },
  { label: '在线', value: 'online' },
  { label: '忙碌', value: 'busy' },
  { label: '未授权', value: 'unauthorized' },
] as const

export const APP_RUN_STATUS = [
  { label: '待执行', value: 'pending' },
  { label: '执行中', value: 'running' },
  { label: '通过', value: 'passed' },
  { label: '失败', value: 'failed' },
] as const

export const APP_TASK_STATUS = [
  { label: '草稿', value: 'draft' },
  { label: '运行中', value: 'running' },
  { label: '通过', value: 'passed' },
  { label: '失败', value: 'failed' },
] as const

export const APP_SESSION_STATUS = [
  { label: '草稿', value: 'draft' },
  { label: '运行中', value: 'running' },
  { label: '已完成', value: 'done' },
] as const

export const APP_STRATEGY_STATUS = [
  { label: '启用', value: 'active' },
  { label: '禁用', value: 'disabled' },
] as const

export const APP_REPORT_STATUS = [
  { label: '通过', value: 'passed' },
  { label: '失败', value: 'failed' },
] as const

export const APP_DEVICE_KIND = [
  { label: '真机', value: 'real' },
  { label: '模拟器', value: 'emulator' },
] as const

export const APP_REPORT_TYPE = [
  { label: '执行报告', value: 'execution' },
] as const
