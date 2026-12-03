/** APP 自动化*/
export type AppExecutionEngineType = 'adb' | 'appium' | 'hypium' | 'hdc'

export interface AppExecutionEngineOption {
  value: AppExecutionEngineType
  label: string
  description: string
  platforms: Array<'android' | 'ios' | 'harmonyos'>
}

export const APP_EXECUTION_ENGINE_OPTIONS: AppExecutionEngineOption[] = [
  {
    value: 'adb',
    label: 'ADB / Agent',
    description: 'Android 设备通过 ADB 或设备云 Agent 执行（默认）',
    platforms: ['android'],
  },
  {
    value: 'appium',
    label: 'Appium',
    description: '通过设备上配置的 Appium Server 地址远程执行（UiAutomator2 / XCUITest）',
    platforms: ['android', 'ios', 'harmonyos'],
  },
  {
    value: 'hdc',
    label: 'HDC',
    description: '鸿蒙 HDC Shell 执行',
    platforms: ['harmonyos'],
  },
  {
    value: 'hypium',
    label: 'Hypium',
    description: '鸿蒙 Hypium 驱动（需安装 hypium 包）',
    platforms: ['harmonyos'],
  },
]

export function enginesForPlatform(platform?: string | null): AppExecutionEngineOption[] {
  if (!platform) return APP_EXECUTION_ENGINE_OPTIONS
  return APP_EXECUTION_ENGINE_OPTIONS.filter((o) =>
    o.platforms.includes(platform as AppExecutionEngineOption['platforms'][number]),
  )
}

export function defaultEngineForPlatform(platform?: string | null): AppExecutionEngineType {
  if (platform === 'ios') return 'appium'
  if (platform === 'harmonyos') return 'hdc'
  return 'adb'
}

export function executionEngineLabel(engine?: string | null): string {
  return APP_EXECUTION_ENGINE_OPTIONS.find((o) => o.value === engine)?.label ?? engine ?? '—'
}
