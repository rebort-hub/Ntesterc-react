import type { UiRecorderStep } from '@/api/uitest/types'

export type LocatorRecord = Record<string, unknown>

const ACTION_LABELS: Record<string, string> = {
  goto: '打开页面',
  navigate: '打开页面',
  open: '打开页面',
  click: '点击',
  dblclick: '双击',
  fill: '输入文本',
  input: '输入文本',
  type: '输入文本',
  hover: '悬停',
  select: '下拉选择',
  drag: '拖动',
  press: '按键',
  switch_tab: '切换标签页',
  enter_iframe: '进入 iframe',
  exit_iframe: '退出 iframe',
  wait: '等待',
  wait_for: '等待元素',
  assert_text: '断言文本',
  assert_visible: '断言可见',
  assert_title: '断言标题',
  screenshot: '截图',
  scroll: '滚动',
  back: '后退',
  forward: '前进',
  refresh: '刷新',
  right_click: '右键',
}

export const RECORDER_STEP_ACTION_OPTIONS = [
  { value: 'goto', label: '打开页面' },
  { value: 'click', label: '点击' },
  { value: 'fill', label: '输入文本' },
  { value: 'wait', label: '等待' },
  { value: 'wait_for', label: '等待元素' },
  { value: 'assert_text', label: '断言文本' },
  { value: 'assert_visible', label: '断言可见' },
  { value: 'assert_title', label: '断言标题' },
  { value: 'hover', label: '悬停' },
  { value: 'dblclick', label: '双击' },
  { value: 'drag', label: '拖动' },
  { value: 'press', label: '按键' },
  { value: 'select', label: '下拉选择' },
  { value: 'switch_tab', label: '切换标签页' },
  { value: 'enter_iframe', label: '进入 iframe' },
  { value: 'exit_iframe', label: '退出 iframe' },
  { value: 'screenshot', label: '截图' },
  { value: 'scroll', label: '滚动' },
  { value: 'back', label: '后退' },
  { value: 'forward', label: '前进' },
  { value: 'refresh', label: '刷新' },
] as const

export function recorderActionLabel(action: string) {
  const key = (action || '').toLowerCase()
  return ACTION_LABELS[key] || action || '操作'
}

export function stripLocatorCandidates(selector?: LocatorRecord | null): LocatorRecord {
  if (!selector || typeof selector !== 'object') return {}
  const { candidates: _c, ...rest } = selector
  return { ...rest }
}

export function listLocatorCandidates(selector?: LocatorRecord | null): LocatorRecord[] {
  if (!selector || typeof selector !== 'object') return []
  const raw = selector.candidates
  if (!Array.isArray(raw)) return []
  return raw.filter((item): item is LocatorRecord => !!item && typeof item === 'object')
}

export function formatLocatorSummary(loc: LocatorRecord): string {
  const by = String(loc.by || 'css').toLowerCase()
  if (by === 'role') {
    const role = String(loc.role || loc.selector || '')
    const name = String(loc.name || loc.role_name || '')
    return name ? `role=${role} · "${name}"` : `role=${role}`
  }
  const value = loc.selector ?? loc.css ?? loc.id ?? loc.name ?? ''
  if (!value && by === 'css') return 'css: (空)'
  return `${by}: ${String(value)}`
}

export function promoteLocatorCandidate(selector: LocatorRecord, candidateIndex: number): LocatorRecord {
  const candidates = listLocatorCandidates(selector)
  if (candidateIndex < 0 || candidateIndex >= candidates.length) {
    return { ...selector }
  }
  const previousPrimary = stripLocatorCandidates(selector)
  const chosen = { ...candidates[candidateIndex] }
  const others = candidates.filter((_, i) => i !== candidateIndex)
  const nextCandidates = [previousPrimary, ...others].filter((item) => Object.keys(item).length > 0)
  const { candidates: _drop, ...chosenFields } = chosen
  return { ...chosenFields, candidates: nextCandidates }
}

export function formatStepDescription(step: UiRecorderStep): string {
  const meta = step.meta as { name?: string } | undefined
  const named = meta?.name?.trim()
  if (named) return named

  const action = (step.action || '').toLowerCase()
  if (action === 'goto' || action === 'navigate' || action === 'open') {
    const url = step.value || step.page_url || ''
    return url ? `打开 ${url}` : '打开页面'
  }
  if (action === 'fill' || action === 'input') {
    const sel = stripLocatorCandidates(step.selector)
    const target = formatLocatorSummary(sel)
    const val = step.value?.trim()
    if (val) return `输入「${val.slice(0, 40)}」· ${target}`
    return target ? `输入 · ${target}` : '输入文本'
  }
  if (action === 'switch_tab') {
    return step.value ? `切换标签页 #${step.value}` : '切换标签页'
  }
  if (action === 'press') {
    return step.value ? `按键 ${step.value}` : '按键'
  }

  const sel = stripLocatorCandidates(step.selector)
  if (Object.keys(sel).length) {
    const tagHint = step.value?.trim()
    const loc = formatLocatorSummary(sel)
    return tagHint ? `${recorderActionLabel(action)} ${tagHint}` : `${recorderActionLabel(action)} · ${loc}`
  }

  if (step.value?.trim()) return `${recorderActionLabel(action)} · ${step.value.trim().slice(0, 80)}`
  return recorderActionLabel(action)
}
