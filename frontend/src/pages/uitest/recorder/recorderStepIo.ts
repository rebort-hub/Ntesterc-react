import type { UiRecorderStep } from '@/api/uitest/types'

export interface CapturedPageElement {
  tag: string
  text?: string
  by: string
  selector: string
  role_name?: string
  locators?: Array<Record<string, unknown>>
  rect?: [number, number, number, number]
  accessible_name?: string
}

export function exportRecorderSteps(steps: UiRecorderStep[], sessionLabel?: string) {
  const payload = {
    version: 1,
    exported_at: new Date().toISOString(),
    label: sessionLabel || '',
    steps,
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `recorder-steps-${Date.now()}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export function capturedElementToSelector(el: CapturedPageElement): Record<string, unknown> {
  const selector: Record<string, unknown> = {
    by: el.by,
    selector: el.selector,
  }
  if (el.role_name) selector.role_name = el.role_name
  if (el.locators?.length) selector.candidates = el.locators
  return selector
}

export function stepToSelector(step: UiRecorderStep): Record<string, unknown> | null {
  if (step.selector && typeof step.selector === 'object') return step.selector
  return null
}

export function parseImportedStepsFile(text: string): UiRecorderStep[] {
  const data = JSON.parse(text) as { steps?: UiRecorderStep[] }
  if (!Array.isArray(data.steps)) {
    throw new Error('JSON 格式不正确，需包含 steps 数组')
  }
  return data.steps
}
