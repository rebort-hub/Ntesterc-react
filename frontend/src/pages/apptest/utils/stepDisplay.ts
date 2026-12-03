import type { AppExecutionStepResult } from '@/api/apptest/types'
import { appRecorderActionLabel } from '../case/recorder/recorderStepDisplay'

type StepLike = AppExecutionStepResult & {
  name?: string
  label?: string
}

const DIRECTION_LABELS: Record<string, string> = {
  up: '向上',
  down: '向下',
  left: '向左',
  right: '向右',
}

function localizeDirectionText(text: string): string {
  return text.replace(/\b(up|down|left|right)\b/gi, (match) => DIRECTION_LABELS[match.toLowerCase()] ?? match)
}

function isRawActionName(name: string, action?: string): boolean {
  const normalized = name.trim().toLowerCase()
  if (!normalized) return true
  if (action && normalized === action.trim().toLowerCase()) return true
  return appRecorderActionLabel(normalized) !== normalized
}

export function formatExecutionStepTitle(step: StepLike): string {
  const action = String(step.action || 'step')
  if (step.name?.trim()) {
    const name = step.name.trim()
    if (!isRawActionName(name, action)) return localizeDirectionText(name)
  }
  if (step.label?.trim()) return localizeDirectionText(step.label.trim())
  return appRecorderActionLabel(action)
}

export function formatExecutionStepDetail(step: StepLike): string {
  if (step.detail?.trim()) return localizeDirectionText(step.detail.trim())
  if (step.error?.trim()) return step.error.trim()
  const title = formatExecutionStepTitle(step)
  if (step.label?.trim() && step.label.trim() !== title) {
    return localizeDirectionText(step.label.trim())
  }
  const action = String(step.action || '').toLowerCase()
  if (action === 'swipe' || action === 'scroll') return '滑动操作'
  if (action === 'back') return '返回键'
  if (action === 'home') return '回到桌面'
  if (action === 'tap') return '点击操作'
  return '—'
}

export function formatExecutionStepStatus(step: StepLike, runStatus?: string, isLast?: boolean): string {
  if (step.ok === false) return '失败'
  if (step.ok === true) return '通过'
  if (runStatus === 'running' && isLast) return '执行中'
  return '待执行'
}

export function formatExecutionStepLog(step: StepLike, index: number): string {
  const title = formatExecutionStepTitle(step)
  const detail = formatExecutionStepDetail(step)
  if (detail && detail !== '—' && detail !== title) {
    return `#${index + 1} ${title} — ${detail}`
  }
  return `#${index + 1} ${title}`
}
