import { APP_TYPE_TO_ACTION } from './stepCatalog'

export const LOCATOR_TYPE_OPTIONS = [
  { value: 'id', label: 'resource-id' },
  { value: 'text', label: 'text' },
  { value: 'accessibility_id', label: 'content-desc' },
  { value: 'xpath', label: 'xpath' },
  { value: 'coordinates', label: '坐标' },
]

export const DIRECTION_OPTIONS = [
  { value: 'up', label: '上滑' },
  { value: 'down', label: '下滑' },
  { value: 'left', label: '左滑' },
  { value: 'right', label: '右滑' },
]

export const ASSERT_TYPE_OPTIONS = [
  { value: 'element_exists', label: '元素存在' },
  { value: 'text_equals', label: '文本等于' },
  { value: 'text_contains', label: '文本包含' },
]

export const WAIT_MODE_OPTIONS = [
  { value: 'seconds', label: '固定时长' },
  { value: 'appear', label: '等待出现' },
  { value: 'disappear', label: '等待消失' },
]

export function createDefaultActionPayload(type: number): Record<string, unknown> {
  const actionType = APP_TYPE_TO_ACTION[type] ?? 'tap'
  const base: Record<string, unknown> = { action_type: actionType }
  switch (actionType) {
    case 'launch_app':
      return { ...base, package: '', activity: '' }
    case 'wait':
      return { ...base, wait_mode: 'seconds', seconds: 2, timeout: 10, locator_type: 'id', locator_value: '' }
    case 'tap':
      return { ...base, locator_type: 'coordinates', locator_value: '', x: 540, y: 1200 }
    case 'input':
      return { ...base, locator_type: 'id', locator_value: '', value: '' }
    case 'swipe':
    case 'scroll':
      return { ...base, direction: 'up', distance: 500 }
    case 'find_element':
      return { ...base, locator_type: 'id', locator_value: '', save_to: '' }
    case 'assert':
      return { ...base, assert_type: 'element_exists', locator_type: 'id', locator_value: '', expected: '' }
    case 'screenshot':
      return { ...base, save_to_var: '' }
    case 'back':
    case 'home':
    case 'recent_task':
    case 'hide_keyboard':
      return base
    case 'long_press':
      return { ...base, locator_type: 'id', locator_value: '', duration: 2000 }
    case 'get_text':
      return { ...base, locator_type: 'id', locator_value: '', save_to_var: '' }
    case 'install_app':
      return { ...base, app_path: '' }
    case 'keyevent':
      return { ...base, code: '66' }
    case 'shell':
      return { ...base, command: '' }
    default:
      return { ...base, locator_type: 'id', locator_value: '' }
  }
}

export function needsLocatorFields(actionType: string): boolean {
  return ['tap', 'input', 'find_element', 'assert', 'long_press', 'get_text', 'wait'].includes(actionType)
}

export function usesCoordinates(action: Record<string, unknown>): boolean {
  return action.locator_type === 'coordinates'
}
