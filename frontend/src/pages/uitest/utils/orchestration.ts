/** 用例步骤编排：画布节点 ↔ 执行脚本 */

import {
  COMPONENT_TYPE_MAP,
  STEP_CATALOG,
  STEP_DEF_BY_NAME,
  STEP_PALETTE,
  TYPE_TO_COMPONENT,
} from './stepCatalog'

export { COMPONENT_TYPE_MAP, STEP_CATALOG, STEP_PALETTE, TYPE_TO_COMPONENT }

const LEGACY_ACTION_TYPE: Record<string, number> = {
  goto: 0,
  open: 0,
  navigate: 0,
  click: 1,
  dblclick: 2,
  double_click: 2,
  fill: 5,
  input: 5,
  type: 5,
  wait: 12,
  sleep: 12,
  js: 17,
  evaluate: 17,
  reload: 20,
  close: 21,
}

export interface OrchScriptStep {
  name: string
  type: number
  status?: boolean
  action?: Record<string, unknown>
  children?: OrchScriptStep[]
}

export interface OrchCanvasNode {
  id: string
  component: string
  name: string
  type: number
  status: boolean
  description: string
  action: Record<string, unknown>
  elementId?: string | number
  children?: OrchCanvasNode[]
}

export interface OrchFlowData {
  version: number
  nodes: OrchCanvasNode[]
  script: OrchScriptStep[]
  variables: Array<{ id: string; name: string; key: string; value: string; description?: string }>
}

let _seq = 0
export function genStepId() {
  _seq += 1
  return `step-${Date.now()}-${_seq}`
}

export function createDefaultFlowData(): OrchFlowData {
  return { version: 1, nodes: [], script: [], variables: [] }
}

function assertPreset(component: string): Record<string, unknown>[] | undefined {
  if (component === '断言元素存在' || component === '断言元素可见') {
    return [{ type: 1, element: '', locator: 1 }]
  }
  if (component === '断言元素不可见') {
    return [{ type: 2, element: '', locator: 1 }]
  }
  if (component === '断言文本包含') {
    return [{ type: 3, element: '' }]
  }
  return undefined
}

export function createDefaultStep(component: string): OrchCanvasNode {
  const def = STEP_DEF_BY_NAME[component]
  const type = COMPONENT_TYPE_MAP[component] ?? def?.type ?? 1
  const displayName = def?.label?.trim() || component
  const action: Record<string, unknown> = { before_wait: 1, after_wait: 1, timeout: 15 }
  const preset = assertPreset(component)
  if (preset) action.assert = preset

  if (type === 0 || type === 13) {
    action.element = 'https://'
  } else if (type === 5 || type === 6) {
    action.input = ''
    action.type = 1
    action.locator = 1
    action.element = ''
  } else if (type === 12) {
    action.element = '3'
  } else if (type === 17) {
    action.element = 'await page.waitForTimeout(1000)'
  } else if (type === 18) {
    action.input = ''
    action.type = 1
    action.locator = 1
    action.element = ''
  } else if (type === 19) {
    action.element = '点击登录按钮'
  } else if (type === 11 || type === 500) {
    action.element = '1'
  } else if (type === 10 || type === 400 || type === 404) {
    action.type = 1
    action.locator = 1
    action.element = ''
    action.target_type = 1
  } else if (type === 100 || type === 113) {
    action.element = '//div[@id="example"]'
  } else if (type === 101) {
    action.type = 1
    action.locator = 1
    action.element = ''
    action.input = ''
  } else if (type === 1100) {
    action.element = 'https://api.example.com'
    action.input = 'GET'
  } else if (type === 117) {
    action.element = 'iframe[name="main"]'
  } else if (def?.pcAction) {
    action.action_type = def.pcAction
    applyPcActionDefaults(action, def.pcAction)
  } else if (STEP_DEF_BY_NAME[component]?.runtime === 'desktop' || STEP_DEF_BY_NAME[component]?.runtime === 'visual') {
    action.element = ''
    action.input = ''
  } else if (!preset) {
    action.type = 1
    action.locator = 1
    action.element = ''
  }

  return {
    id: genStepId(),
    component,
    name: displayName,
    type,
    status: true,
    description: '',
    action,
  }
}

const PC_ACTION_DEFAULTS: Record<string, Record<string, unknown>> = {
  launch: {},
  tap: { locator_type: 'auto_id', locator_value: '', click_type: 'click' },
  input: { locator_type: 'auto_id', locator_value: '', value: '', clear: true },
  select_text: { locator_type: 'auto_id', locator_value: '', select_mode: 'all' },
  key: { keys: '{ENTER}' },
  menu_select: { menu_path: '文件->新建' },
  assert: { assert_type: 'element_exists', locator_type: 'auto_id', locator_value: '', expected: '' },
  wait: { wait_mode: 'seconds', seconds: 2 },
  screenshot: { save_to_var: '' },
  focus: {},
  maximize: {},
  minimize: {},
  restore: {},
  scroll: { direction: 'down', clicks: 3 },
  close: {},
}

function applyPcActionDefaults(action: Record<string, unknown>, pcAction: string) {
  const preset = PC_ACTION_DEFAULTS[pcAction]
  if (!preset) return
  for (const [key, value] of Object.entries(preset)) {
    if (action[key] === undefined) action[key] = value
  }
}

function unwrapFlowRoot(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {}
  const obj = raw as Record<string, unknown>
  if (obj.flow_data != null) {
    const nested = obj.flow_data
    if (typeof nested === 'string') {
      try {
        const parsed = JSON.parse(nested) as Record<string, unknown>
        return parsed && typeof parsed === 'object' ? parsed : obj
      } catch {
        return obj
      }
    }
    if (typeof nested === 'object') return nested as Record<string, unknown>
  }
  return obj
}

function normalizeLegacyStep(step: Record<string, unknown>, index: number): OrchScriptStep {
  if (step.type != null && step.action && typeof step.action === 'object') {
    const component = String(step.component || step.typeName || step.label || step.name || '')
    let stepType = Number(step.type)
    if (
      stepType !== 0 &&
      stepType !== 13 &&
      (component === '打开网址' ||
        component === '打开页面' ||
        String(step.name || step.title || '').includes('打开网址'))
    ) {
      stepType = 0
    }
    return {
      name: String(step.name || step.title || `步骤 ${index + 1}`),
      type: stepType,
      status: step.status !== false,
      action: { ...(step.action as Record<string, unknown>) },
      children: Array.isArray(step.children)
        ? (step.children as Record<string, unknown>[]).map((child, i) => normalizeLegacyStep(child, i))
        : undefined,
    }
  }

  const component = String(step.component || step.typeName || step.label || '')
  const legacyAction = String(step.action || '').toLowerCase()
  const type =
    Number(step.type) ||
    COMPONENT_TYPE_MAP[component] ||
    LEGACY_ACTION_TYPE[legacyAction] ||
    1
  let resolvedType = type
  if (
    resolvedType !== 0 &&
    resolvedType !== 13 &&
    (component === '打开网址' ||
      component === '打开页面' ||
      String(step.name || step.title || '').includes('打开网址'))
  ) {
    resolvedType = 0
  }

  const action: Record<string, unknown> = {
    ...(typeof step.action === 'object' && step.action ? (step.action as Record<string, unknown>) : {}),
    ...(typeof step.config === 'object' && step.config ? (step.config as Record<string, unknown>) : {}),
  }

  if (resolvedType === 0) {
    action.element =
      action.element ||
      step.url ||
      step.value ||
      step.target ||
      action.url ||
      'https://'
  }
  if (resolvedType === 5 || resolvedType === 6) {
    action.input = action.input || step.value || step.text || ''
    action.type = action.type ?? 1
    action.locator = action.locator ?? 1
    action.element = action.element || step.selector || ''
  }
  if (resolvedType === 12) {
    action.element = action.element || step.value || step.seconds || '3'
  }
  if ([1, 2, 3, 4, 7, 16, 18].includes(resolvedType)) {
    action.type = action.type ?? 1
    action.locator = action.locator ?? 1
    action.element = action.element || step.selector || step.locator || ''
  }
  if (resolvedType === 17) {
    action.element = action.element || step.script || step.code || ''
  }

  const eid = step.elementId ?? step.element_id
  if (eid != null) {
    action.type = 2
    action.element_id = Array.isArray(eid) ? eid : [Number(eid)]
  }

  return {
    name: String(step.name || step.title || component || `步骤 ${index + 1}`),
    type: resolvedType,
    status: step.status !== false,
    action,
    children: Array.isArray(step.children)
      ? (step.children as Record<string, unknown>[]).map((child, i) => normalizeLegacyStep(child, i))
      : undefined,
  }
}

function normalizeCanvasNode(node: Record<string, unknown>, index: number): OrchCanvasNode {
  const component = String(
    node.component || node.typeName || node.label || TYPE_TO_COMPONENT[Number(node.type)] || '点击元素',
  )
  const type = Number(node.type) || COMPONENT_TYPE_MAP[component] || 1
  const action =
    typeof node.action === 'object' && node.action
      ? { ...(node.action as Record<string, unknown>) }
      : createDefaultStep(component).action

  let elementId: string | number | undefined
  const eid = node.elementId ?? action.element_id ?? action.elementId
  if (Array.isArray(eid) && eid.length) elementId = eid[eid.length - 1] as string | number
  else if (eid != null && eid !== '') elementId = eid as string | number

  return {
    id: String(node.id || genStepId()),
    component,
    name: String(node.name || node.title || component || `步骤 ${index + 1}`),
    type,
    status: node.status !== false,
    description: String(node.description || action.description || ''),
    action,
    elementId,
    children: Array.isArray(node.children)
      ? (node.children as Record<string, unknown>[]).map((child, i) => normalizeCanvasNode(child, i))
      : undefined,
  }
}

export function scriptToNodes(script: OrchScriptStep[]): OrchCanvasNode[] {
  return script.map((step) => {
    const component = TYPE_TO_COMPONENT[step.type] ?? step.name ?? '点击元素'
    const action = { ...(step.action ?? {}) }
    let elementId: string | number | undefined
    const eid = action.element_id ?? action.elementId
    if (Array.isArray(eid) && eid.length) elementId = eid[eid.length - 1] as string | number
    else if (eid != null) elementId = eid as string | number
    return {
      id: genStepId(),
      component,
      name: step.name || component,
      type: step.type,
      status: step.status !== false,
      description: String(action.description ?? ''),
      action,
      elementId,
      children: step.children?.length ? scriptToNodes(step.children) : undefined,
    }
  })
}

export function nodesToScript(nodes: OrchCanvasNode[]): OrchScriptStep[] {
  return nodes.map((node) => {
    const action = { ...node.action }
    if (node.description) action.description = node.description
    if (node.elementId != null && node.elementId !== '') {
      action.type = 2
      action.element_id = [Number(node.elementId)]
    }
    let stepType = node.type
    if (
      stepType !== 0 &&
      stepType !== 13 &&
      (node.component === '打开网址' ||
        node.component === '打开页面' ||
        node.name.includes('打开网址'))
    ) {
      stepType = 0
    }
    const step: OrchScriptStep = {
      name: node.name || node.component,
      type: stepType,
      status: node.status,
      action,
    }
    if (node.children?.length) step.children = nodesToScript(node.children)
    return step
  })
}

function collectStepsFromCaseItem(caseItem: Record<string, unknown>): OrchScriptStep[] {
  const direct = caseItem.steps ?? caseItem.script
  if (Array.isArray(direct) && direct.length) {
    return (direct as Record<string, unknown>[]).map((step, index) => normalizeLegacyStep(step, index))
  }
  const nested = caseItem.flow_data ?? caseItem.flow
  if (nested && typeof nested === 'object') {
    const nestedObj = unwrapFlowRoot(nested as Record<string, unknown>)
    const script = nestedObj.script ?? nestedObj.steps
    if (Array.isArray(script) && script.length) {
      return (script as Record<string, unknown>[]).map((step, index) => normalizeLegacyStep(step, index))
    }
    if (Array.isArray(nestedObj.nodes) && nestedObj.nodes.length) {
      return (nestedObj.nodes as Record<string, unknown>[]).map((node, index) =>
        normalizeLegacyStep(node, index),
      )
    }
  }
  return []
}

function extractStepsFromCases(flowData: Record<string, unknown>): OrchScriptStep[] {
  const cases = flowData.cases ?? flowData.test_cases ?? flowData.scenarios ?? flowData.items
  if (!Array.isArray(cases) || !cases.length) return []
  const merged: OrchScriptStep[] = []
  for (const caseItem of cases) {
    if (!caseItem || typeof caseItem !== 'object') continue
    merged.push(...collectStepsFromCaseItem(caseItem as Record<string, unknown>))
  }
  return merged
}

export function extractNodesFromFlow(flowData: Record<string, unknown> | null | undefined): OrchCanvasNode[] {
  if (!flowData) return []
  const root = unwrapFlowRoot(flowData)
  const nodes = root.nodes
  if (Array.isArray(nodes) && nodes.length) {
    return (nodes as Record<string, unknown>[]).map((node, index) => normalizeCanvasNode(node, index))
  }
  const script = root.script ?? root.steps
  if (Array.isArray(script) && script.length) {
    const normalized = (script as Record<string, unknown>[]).map((step, index) =>
      normalizeLegacyStep(step, index),
    )
    return scriptToNodes(normalized)
  }
  const caseSteps = extractStepsFromCases(root)
  if (caseSteps.length) {
    return scriptToNodes(caseSteps)
  }
  return []
}

export function parseFlowData(raw?: string | null): OrchFlowData {
  if (!raw?.trim()) return createDefaultFlowData()
  try {
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed)) {
      const nodes = scriptToNodes(
        parsed.map((step, index) => normalizeLegacyStep(step as Record<string, unknown>, index)),
      )
      return { version: 1, nodes, script: nodesToScript(nodes), variables: [] }
    }
    const parsedObj = (parsed && typeof parsed === 'object' ? parsed : {}) as Record<string, unknown>
    const root = unwrapFlowRoot(parsedObj)
    const nodes = extractNodesFromFlow(root)
    const variables = Array.isArray(root.variables)
      ? (root.variables as OrchFlowData['variables'])
      : Array.isArray(parsedObj.variables)
        ? (parsedObj.variables as OrchFlowData['variables'])
        : []
    return {
      version: Number(root.version ?? parsedObj.version ?? 1),
      nodes,
      script: nodesToScript(nodes),
      variables,
    }
  } catch {
    return createDefaultFlowData()
  }
}

export function mergeFlowSources(...sources: Array<string | null | undefined>): OrchFlowData {
  for (const source of sources) {
    const parsed = parseFlowData(source)
    if (parsed.nodes.length) return parsed
  }
  return parseFlowData(sources.find((item) => item?.trim()) ?? null)
}

export function serializeFlowData(flow: OrchFlowData): string {
  const script = nodesToScript(flow.nodes)
  return JSON.stringify({ ...flow, script })
}

export function stepSummary(node: OrchCanvasNode): string {
  const action = node.action ?? {}
  if (node.type === 0 || node.type === 13) return String(action.element ?? '')
  if (node.type === 5 || node.type === 6) return String(action.input ?? '')
  if (node.type === 12) return `等待 ${action.element ?? 1} 秒`
  if (node.type === 17) return String(action.element ?? '').slice(0, 48)
  if (node.type === 18) return String(action.input ?? '上传文件')
  if (node.type === 19) return String(action.element ?? '')
  if (Array.isArray(action.assert) && action.assert.length) {
    const first = action.assert[0] as Record<string, unknown>
    return String(first.element ?? '断言')
  }
  if (node.elementId != null) return `元素 #${node.elementId}`
  return String(action.element ?? action.input ?? '')
}

export function needsElementBinding(type: number): boolean {
  return ![0, 10, 11, 12, 13, 14, 15, 17, 19, 20, 21].includes(type)
}
