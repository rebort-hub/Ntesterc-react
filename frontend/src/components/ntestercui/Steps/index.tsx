'use client'

import { IconCheck } from '@tabler/icons-react'
import { cn } from '@/lib/utils'
import '@/styles/core/steps.css'

export type StepStatus = 'wait' | 'process' | 'finish' | 'error'

export interface StepItem {
  title: React.ReactNode
  description?: React.ReactNode
  disabled?: boolean
  status?: StepStatus
}

export interface StepsProps {
  /** 当前步骤索引，从 0 开始 */
  current?: number
  items?: StepItem[]
  /** 点击步骤切换，未传则不可点击 */
  onChange?: (current: number) => void
  size?: 'default' | 'small'
  className?: string
}

function resolveStatus(item: StepItem, index: number, current: number): StepStatus {
  if (item.status) return item.status
  if (index < current) return 'finish'
  if (index === current) return 'process'
  return 'wait'
}

export default function Steps({
  current = 0,
  items = [],
  onChange,
  size = 'default',
  className,
}: StepsProps) {
  return (
    <ol className={cn('app-steps', size === 'small' && 'app-steps--small', className)}>
      {items.map((item, index) => {
        const status = resolveStatus(item, index, current)
        const isLast = index === items.length - 1
        const clickable = !!onChange && !item.disabled

        return (
          <li key={index} className={cn('app-steps__item', `is-${status}`)}>
            <button
              type="button"
              className="app-steps__trigger"
              disabled={!clickable}
              onClick={() => clickable && onChange?.(index)}
            >
              <span className="app-steps__icon">
                {status === 'finish' ? (
                  <IconCheck size={size === 'small' ? 12 : 14} stroke={2.5} aria-hidden />
                ) : (
                  index + 1
                )}
              </span>
              <span className="app-steps__content">
                <span className="app-steps__title">{item.title}</span>
                {item.description ? (
                  <span className="app-steps__description">{item.description}</span>
                ) : null}
              </span>
            </button>
            {!isLast ? <span className="app-steps__tail" aria-hidden /> : null}
          </li>
        )
      })}
    </ol>
  )
}
