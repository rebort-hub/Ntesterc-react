export type AppStepRuntime = 'android' | 'ios' | 'harmonyos' | 'common'

export interface AppStepCatalogItem {
  name: string
  type: number
  runtime: AppStepRuntime

  action: string
  implemented: boolean
}

export interface AppStepCatalogCategory {
  key: string
  label: string
  items: AppStepCatalogItem[]
}


export const APP_STEP_CATALOG: AppStepCatalogCategory[] = [
  {
    key: 'app',
    label: 'APP 操作',
    items: [
      { name: '启动应用', type: 1, runtime: 'android', action: 'launch_app', implemented: true },
      { name: '点击', type: 3, runtime: 'android', action: 'tap', implemented: true },
      { name: '输入文本', type: 4, runtime: 'android', action: 'input', implemented: true },
      { name: '滑动', type: 5, runtime: 'android', action: 'swipe', implemented: true },
      { name: '查找元素', type: 6, runtime: 'android', action: 'find_element', implemented: true },
      { name: '断言', type: 7, runtime: 'android', action: 'assert', implemented: true },
      { name: '截图', type: 8, runtime: 'android', action: 'screenshot', implemented: true },
      { name: '返回键', type: 9, runtime: 'android', action: 'back', implemented: true },
      { name: '回到桌面', type: 10, runtime: 'android', action: 'home', implemented: true },
      { name: '进入后台', type: 11, runtime: 'android', action: 'recent_task', implemented: true },
      { name: '长按', type: 12, runtime: 'android', action: 'long_press', implemented: true },
      { name: '滚动', type: 13, runtime: 'android', action: 'scroll', implemented: true },
      { name: '隐藏键盘', type: 14, runtime: 'android', action: 'hide_keyboard', implemented: true },
      { name: '获取文本', type: 15, runtime: 'android', action: 'get_text', implemented: true },
      { name: '等待', type: 2, runtime: 'common', action: 'wait', implemented: true },
      { name: '安装应用', type: 16, runtime: 'android', action: 'install_app', implemented: true },
    ],
  },
  {
    key: 'advanced',
    label: '高级',
    items: [
      { name: '按键', type: 17, runtime: 'android', action: 'keyevent', implemented: true },
      { name: 'Shell命令', type: 18, runtime: 'android', action: 'shell', implemented: true },
    ],
  },
]

export const APP_STEP_PALETTE = APP_STEP_CATALOG.flatMap((group) => group.items)

export const APP_COMPONENT_TYPE_MAP: Record<string, number> = APP_STEP_PALETTE.reduce(
  (acc, item) => {
    acc[item.name] = item.type
    return acc
  },
  {} as Record<string, number>,
)

export const APP_TYPE_TO_COMPONENT: Record<number, string> = APP_STEP_PALETTE.reduce(
  (acc, item) => {
    acc[item.type] = item.name
    return acc
  },
  {} as Record<number, string>,
)

export const APP_TYPE_TO_ACTION: Record<number, string> = APP_STEP_PALETTE.reduce(
  (acc, item) => {
    acc[item.type] = item.action
    return acc
  },
  {} as Record<number, string>,
)


export const APP_LEGACY_COMPONENT_ALIASES: Record<string, string> = {
  点击坐标: '点击',
  点击元素: '点击',
}
