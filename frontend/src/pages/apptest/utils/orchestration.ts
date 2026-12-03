import {
  APP_COMPONENT_TYPE_MAP,
  APP_LEGACY_COMPONENT_ALIASES,
  APP_STEP_CATALOG,
  APP_STEP_PALETTE,
  APP_TYPE_TO_ACTION,
  APP_TYPE_TO_COMPONENT,
} from './stepCatalog'
import { createDefaultActionPayload } from './appActionDefaults'

export { APP_STEP_CATALOG, APP_STEP_PALETTE, APP_TYPE_TO_COMPONENT }

export interface AppOrchCanvasNode {
  id: string
  component: string
  name: string
  type: number
  status: boolean
  description: string
  action: Record<string, unknown>
  elementId?: string | number
}

export interface AppOrchFlowData {
  version: number
  nodes: AppOrchCanvasNode[]
  script: Record<string, unknown>[]
  variables: Array<{ id: string; name: string; key: string; value: string; description?: string }>
}

let _seq = 0
export function genAppStepId() {
  _seq += 1
  return `app-step-${Date.now()}-${_seq}`
}

export function createDefaultAppFlowData(): AppOrchFlowData {
  return { version: 1, nodes: [], script: [], variables: [] }
}

const LEGACY_ACTION_ALIASES: Record<string, string> = {
  launch: 'launch_app',
  sleep: 'wait',
  tap_element: 'tap',
}

function resolveComponentName(name: string): string {
  return APP_LEGACY_COMPONENT_ALIASES[name] ?? name
}

function resolveActionName(action: string): string {
  const lower = action.toLowerCase()
  return LEGACY_ACTION_ALIASES[lower] ?? lower
}

export function createDefaultAppStep(component: string): AppOrchCanvasNode {
  const resolved = resolveComponentName(component)
  const type = APP_COMPONENT_TYPE_MAP[resolved] ?? 3
  return {
    id: genAppStepId(),
    component: resolved,
    name: resolved,
    type,
    status: true,
    description: '',
    action: createDefaultActionPayload(type),
  }
}

function runnerStepFromNode(node: AppOrchCanvasNode): Record<string, unknown> | null {
  if (!node.status) return null
  const action = node.action ?? {}
  const actionType = resolveActionName(String(action.action_type || APP_TYPE_TO_ACTION[node.type] || ''))
  if (!actionType) return null
  const step: Record<string, unknown> = { action: actionType }

  if (actionType === 'launch_app') {
    step.package = action.package || action.element || ''
    if (action.activity) step.activity = action.activity
  }
  if (actionType === 'wait') {
    step.wait_mode = action.wait_mode ?? 'seconds'
    if (step.wait_mode === 'seconds') {
      step.seconds = Number(action.seconds ?? (action.ms != null ? Number(action.ms) / 1000 : 2))
    } else {
      step.locator_type = action.locator_type
      step.locator_value = action.locator_value
      step.timeout = Number(action.timeout ?? 10)
    }
  }
  if (actionType === 'tap') {
    if (action.locator_type === 'coordinates' || (action.x != null && action.y != null && !action.locator_value)) {
      step.x = Number(action.x ?? 0)
      step.y = Number(action.y ?? 0)
    } else {
      step.locator_type = action.locator_type
      step.locator_value = action.locator_value
    }
  }
  if (actionType === 'input') {
    step.value = String(action.value ?? action.input ?? '')
    step.locator_type = action.locator_type
    step.locator_value = action.locator_value
    if (action.x != null) step.x = Number(action.x)
    if (action.y != null) step.y = Number(action.y)
  }
  if (actionType === 'swipe' || actionType === 'scroll') {
    step.direction = action.direction ?? 'up'
    step.distance = Number(action.distance ?? 500)
  }
  if (actionType === 'find_element') {
    step.locator_type = action.locator_type
    step.locator_value = action.locator_value
    if (action.save_to) step.save_to = action.save_to
  }
  if (actionType === 'assert') {
    step.assert_type = action.assert_type ?? 'element_exists'
    step.locator_type = action.locator_type
    step.locator_value = action.locator_value
    if (action.expected) step.expected = action.expected
  }
  if (actionType === 'screenshot' && action.save_to_var) step.save_to_var = action.save_to_var
  if (actionType === 'long_press') {
    step.locator_type = action.locator_type
    step.locator_value = action.locator_value
    step.duration = Number(action.duration ?? 2000)
  }
  if (actionType === 'get_text') {
    step.locator_type = action.locator_type
    step.locator_value = action.locator_value
    if (action.save_to_var) step.save_to_var = action.save_to_var
  }
  if (actionType === 'install_app') step.app_path = action.app_path
  if (actionType === 'keyevent') step.code = String(action.code ?? action.element ?? '66')
  if (actionType === 'shell') step.command = String(action.command ?? action.element ?? '')
  if (node.elementId != null) step.element_id = node.elementId
  step.name = node.name
  step.label = stepSummary(node)
  return step
}

export function nodesToRunnerSteps(nodes: AppOrchCanvasNode[]): Record<string, unknown>[] {
  return nodes.map(runnerStepFromNode).filter((item): item is Record<string, unknown> => item != null)
}

function normalizeRunnerNode(step: Record<string, unknown>, _index: number): AppOrchCanvasNode {
  const actionName = resolveActionName(String(step.action || ''))
  const typeEntry = Object.entries(APP_TYPE_TO_ACTION).find(([, value]) => value === actionName)
  const type = typeEntry ? Number(typeEntry[0]) : 3
  const component = APP_TYPE_TO_COMPONENT[type] ?? '点击'
  const action = createDefaultActionPayload(type)
  action.action_type = actionName

  if (actionName === 'launch_app') {
    action.package = step.package ?? ''
    action.activity = step.activity ?? ''
  }
  if (actionName === 'wait') {
    action.wait_mode = step.wait_mode ?? (step.ms != null ? 'seconds' : 'seconds')
    action.seconds = step.seconds ?? (step.ms != null ? Number(step.ms) / 1000 : 2)
    action.locator_type = step.locator_type ?? 'id'
    action.locator_value = step.locator_value ?? ''
    action.timeout = step.timeout ?? 10
  }
  if (actionName === 'tap') {
    if (step.x != null || step.y != null) {
      action.locator_type = 'coordinates'
      action.x = step.x ?? 540
      action.y = step.y ?? 1200
    } else {
      action.locator_type = step.locator_type ?? 'id'
      action.locator_value = step.locator_value ?? ''
    }
  }
  if (actionName === 'input') {
    action.value = step.value ?? ''
    action.locator_type = step.locator_type ?? 'id'
    action.locator_value = step.locator_value ?? ''
  }
  if (actionName === 'swipe' || actionName === 'scroll') {
    action.direction = step.direction ?? 'up'
    action.distance = step.distance ?? 500
  }
  if (actionName === 'find_element') {
    action.locator_type = step.locator_type ?? 'id'
    action.locator_value = step.locator_value ?? ''
    action.save_to = step.save_to ?? ''
  }
  if (actionName === 'assert') {
    action.assert_type = step.assert_type ?? 'element_exists'
    action.locator_type = step.locator_type ?? 'id'
    action.locator_value = step.locator_value ?? ''
    action.expected = step.expected ?? ''
  }
  if (actionName === 'screenshot') action.save_to_var = step.save_to_var ?? ''
  if (actionName === 'long_press') {
    action.locator_type = step.locator_type ?? 'id'
    action.locator_value = step.locator_value ?? ''
    action.duration = step.duration ?? 2000
  }
  if (actionName === 'get_text') {
    action.locator_type = step.locator_type ?? 'id'
    action.locator_value = step.locator_value ?? ''
    action.save_to_var = step.save_to_var ?? ''
  }
  if (actionName === 'install_app') action.app_path = step.app_path ?? ''
  if (actionName === 'keyevent') action.code = step.code ?? '66'
  if (actionName === 'shell') action.command = step.command ?? ''

  return {
    id: genAppStepId(),
    component,
    name: component,
    type,
    status: true,
    description: '',
    action,
    elementId: step.element_id as string | number | undefined,
  }
}

function normalizeCanvasNode(node: Record<string, unknown>, _index: number): AppOrchCanvasNode {
  if (node.action && typeof node.action === 'object' && !Array.isArray(node.action)) {
    const rawComponent = String(node.component || node.name || APP_TYPE_TO_COMPONENT[Number(node.type)] || '点击')
    const component = resolveComponentName(rawComponent)
    const type = Number(node.type) || APP_COMPONENT_TYPE_MAP[component] || 3
    const action = { ...createDefaultActionPayload(type), ...(node.action as Record<string, unknown>) }
    if (!action.action_type) action.action_type = APP_TYPE_TO_ACTION[type]
    return {
      id: String(node.id || genAppStepId()),
      component,
      name: String(node.name || component || `步骤 ${_index + 1}`),
      type,
      status: node.status !== false,
      description: String(node.description || ''),
      action,
      elementId: (node.elementId ?? action.element_id) as string | number | undefined,
    }
  }
  return normalizeRunnerNode(node, _index)
}

export function parseAppFlowData(raw?: string | null): AppOrchFlowData {
  if (!raw?.trim()) return createDefaultAppFlowData()
  try {
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed)) {
      const nodes = parsed.map((step, index) => normalizeRunnerNode(step as Record<string, unknown>, index))
      return { version: 1, nodes, script: nodesToRunnerSteps(nodes), variables: [] }
    }
    const root = (parsed && typeof parsed === 'object' ? parsed : {}) as Record<string, unknown>
    const nodesRaw = root.nodes
    const nodes = Array.isArray(nodesRaw)
      ? nodesRaw.map((node, index) => normalizeCanvasNode(node as Record<string, unknown>, index))
      : []
    if (!nodes.length && Array.isArray(root.script)) {
      const fromScript = (root.script as Record<string, unknown>[]).map((step, index) =>
        normalizeRunnerNode(step, index),
      )
      return {
        version: Number(root.version ?? 1),
        nodes: fromScript,
        script: nodesToRunnerSteps(fromScript),
        variables: [],
      }
    }
    return {
      version: Number(root.version ?? 1),
      nodes,
      script: nodesToRunnerSteps(nodes),
      variables: Array.isArray(root.variables) ? (root.variables as AppOrchFlowData['variables']) : [],
    }
  } catch {
    return createDefaultAppFlowData()
  }
}

export function mergeAppFlowSources(...sources: Array<string | null | undefined>): AppOrchFlowData {
  for (const source of sources) {
    const parsed = parseAppFlowData(source)
    if (parsed.nodes.length) return parsed
  }
  return parseAppFlowData(sources.find((item) => item?.trim()) ?? null)
}

export function serializeAppFlowData(flow: AppOrchFlowData): string {
  const script = nodesToRunnerSteps(flow.nodes)
  return JSON.stringify({ ...flow, script })
}

export function stepSummary(node: AppOrchCanvasNode): string {
  const action = node.action ?? {}
  const actionType = resolveActionName(String(action.action_type || APP_TYPE_TO_ACTION[node.type] || ''))
  if (actionType === 'launch_app') return String(action.package || '启动应用')
  if (actionType === 'wait') {
    if (action.wait_mode === 'appear') return `等待出现 ${action.locator_value || ''}`
    if (action.wait_mode === 'disappear') return `等待消失 ${action.locator_value || ''}`
    return `等待 ${action.seconds ?? 2}s`
  }
  if (actionType === 'tap') {
    if (action.locator_type === 'coordinates' || action.x != null) {
      return `坐标 (${action.x}, ${action.y})`
    }
    return `${action.locator_type}:${action.locator_value || '元素'}`
  }
  if (actionType === 'input') return String(action.value || '输入文本')
  if (actionType === 'swipe' || actionType === 'scroll') {
    return `${actionType === 'scroll' ? '滚动' : '滑动'} ${action.direction ?? 'up'}`
  }
  if (actionType === 'find_element') return `查找 ${action.locator_value || ''}`
  if (actionType === 'assert') return `断言 ${action.assert_type ?? 'element_exists'}`
  if (actionType === 'screenshot') return '截图'
  if (actionType === 'back') return '返回键'
  if (actionType === 'home') return '回到桌面'
  if (actionType === 'recent_task') return '进入后台'
  if (actionType === 'long_press') return `长按 ${action.duration ?? 2000}ms`
  if (actionType === 'hide_keyboard') return '隐藏键盘'
  if (actionType === 'get_text') return `获取文本 ${action.locator_value || ''}`
  if (actionType === 'install_app') return String(action.app_path || '安装应用')
  if (actionType === 'keyevent') return `按键 ${action.code ?? '66'}`
  if (actionType === 'shell') return String(action.command || 'Shell')
  if (node.elementId != null) return `元素 #${node.elementId}`
  return node.description || node.name
}

export function needsElementBinding(type: number): boolean {
  return [3, 4, 6, 7, 12, 15].includes(type)
}
