import type { AppRecorderStep } from '@/api/apptest/types'

const ACTION_LABELS: Record<string, string> = {
  launch_app: '启动应用',
  tap: '点击',
  input: '输入文本',
  swipe: '滑动',
  scroll: '滚动',
  find_element: '查找元素',
  assert: '断言',
  screenshot: '截图',
  back: '返回键',
  home: '回到桌面',
  recent_task: '进入后台',
  long_press: '长按',
  hide_keyboard: '隐藏键盘',
  get_text: '获取文本',
  wait: '等待',
  install_app: '安装应用',
  keyevent: '按键',
  shell: 'Shell',
  text: '输入文本',
}

export function appRecorderActionLabel(action: string): string {
  return ACTION_LABELS[action.toLowerCase()] ?? action
}

export function describeAppRecorderStep(step: AppRecorderStep): string {
  const action = (step.action || '').toLowerCase()
  const loc = step.locator ?? {}
  if (action === 'launch_app') return String(step.value || step.package_name || '启动应用')
  if (action === 'tap') {
    if (loc.locator_type === 'coordinates' || loc.x != null) {
      return `坐标 (${loc.x}, ${loc.y})`
    }
    return `${loc.locator_type || 'id'}: ${loc.locator_value || ''}`
  }
  if (action === 'input' || action === 'text') return String(step.value || '输入')
  if (action === 'swipe' || action === 'scroll') {
    return `${appRecorderActionLabel(action)} ${String(loc.direction || 'up')}`
  }
  if (action === 'wait') {
    if (loc.wait_mode === 'seconds' || step.value) return `等待 ${loc.seconds ?? step.value ?? 2}s`
    return `等待元素 ${loc.locator_value || ''}`
  }
  if (action === 'keyevent') return `按键 ${step.value || ''}`
  return step.meta?.name ? String(step.meta.name) : appRecorderActionLabel(action)
}
