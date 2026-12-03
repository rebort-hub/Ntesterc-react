import type { AppExecutionEngineType } from '../constants/executionEngines'

export type AppDriverTransport =
  | 'appium_server'
  | 'aitest'
  | 'hypium_gateway'
  | 'hypium_local'

export interface DeviceDriverExtra {
  executionEngine?: AppExecutionEngineType
  driverTransport?: AppDriverTransport
  appiumServer?: string
  aitestServer?: string
  hypiumServer?: string
  appPackage?: string
  appActivity?: string
  bundleId?: string
}

export const DRIVER_TRANSPORT_OPTIONS: Array<{ value: AppDriverTransport; label: string; hint: string }> = [
  {
    value: 'appium_server',
    label: 'Appium Server',
    hint: '办公网/本机启动 Appium，填写可被云平台访问的 URL（如 http://公网IP:4723）',
  },
  {
    value: 'aitest',
    label: 'AiTest / uitest',
    hint: '鸿蒙设备 uitest 守护进程端口，经 Agent 端口转发后填写 host:8012',
  },
  {
    value: 'hypium_gateway',
    label: 'Hypium 网关',
    hint: 'Hypium MCP / HTTP 网关地址（执行节点侧部署）',
  },
  {
    value: 'hypium_local',
    label: 'Hypium 本机',
    hint: '在与设备同网的执行节点安装 hypium 包，由 Agent 或本机后端直连',
  },
]

export function parseDeviceExtraConfig(raw?: string | null): DeviceDriverExtra {
  if (!raw?.trim()) return {}
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>
    return {
      executionEngine: (obj.executionEngine ?? obj.execution_engine) as AppExecutionEngineType | undefined,
      driverTransport: (obj.driverTransport ?? obj.driver_transport) as AppDriverTransport | undefined,
      appiumServer: String(obj.appiumServer ?? obj.appium_server ?? '').trim() || undefined,
      aitestServer: String(obj.aitestServer ?? obj.aitest_server ?? '').trim() || undefined,
      hypiumServer: String(obj.hypiumServer ?? obj.hypium_server ?? '').trim() || undefined,
      appPackage: String(obj.appPackage ?? obj.app_package ?? '').trim() || undefined,
      appActivity: String(obj.appActivity ?? obj.app_activity ?? '').trim() || undefined,
      bundleId: String(obj.bundleId ?? obj.bundle_id ?? '').trim() || undefined,
    }
  } catch {
    return {}
  }
}

function driverFieldsToObject(merged: DeviceDriverExtra): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (merged.executionEngine) out.executionEngine = merged.executionEngine
  if (merged.driverTransport) out.driverTransport = merged.driverTransport
  if (merged.appiumServer) out.appiumServer = merged.appiumServer.trim()
  if (merged.aitestServer) out.aitestServer = merged.aitestServer.trim()
  if (merged.hypiumServer) out.hypiumServer = merged.hypiumServer.trim()
  if (merged.appPackage) out.appPackage = merged.appPackage.trim()
  if (merged.appActivity) out.appActivity = merged.appActivity.trim()
  if (merged.bundleId) out.bundleId = merged.bundleId.trim()
  return out
}

export function buildDeviceExtraConfig(
  base: DeviceDriverExtra,
  patch: Partial<DeviceDriverExtra>,
): string {
  return JSON.stringify(driverFieldsToObject({ ...base, ...patch }))
}

/** 合并驱动配置到设备已有 extra_config（保留 agentHostId 等字段） */
export function mergeDeviceExtraConfig(
  rawExtra: string | null | undefined,
  patch: DeviceDriverExtra,
): string {
  let obj: Record<string, unknown> = {}
  if (rawExtra?.trim()) {
    try {
      const parsed = JSON.parse(rawExtra) as Record<string, unknown>
      if (parsed && typeof parsed === 'object') obj = parsed
    } catch {
      obj = {}
    }
  }
  const base = parseDeviceExtraConfig(rawExtra)
  return JSON.stringify({ ...obj, ...driverFieldsToObject({ ...base, ...patch }) })
}

export function defaultDriverTransport(
  platform: string,
  engine?: AppExecutionEngineType,
): AppDriverTransport {
  if (engine === 'hypium') {
    return 'hypium_local'
  }
  if (platform === 'harmonyos' && engine === 'hdc') {
    return 'aitest'
  }
  return 'appium_server'
}
