import { useEffect, useRef } from 'react'

export type RecorderLogLevel = 'info' | 'success' | 'error' | 'warning'

export interface RecorderLogEntry {
  id: string
  time: string
  level: RecorderLogLevel
  message: string
}

interface RecorderExecutionLogProps {
  open: boolean
  logs: RecorderLogEntry[]
  onToggle: () => void
  onClear: () => void
}

export function RecorderExecutionLog({ open, logs, onToggle, onClear }: RecorderExecutionLogProps) {
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = bodyRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [logs, open])

  if (!open) {
    return (
      <div className="ui-recorder-log ui-recorder-log--collapsed">
        <button type="button" className="ui-recorder-log__toggle" onClick={onToggle}>
          展开执行日志 ({logs.length})
        </button>
      </div>
    )
  }

  return (
    <div className="ui-recorder-log">
      <div className="ui-recorder-log__head">
        <span className="ui-recorder-log__title">执行日志</span>
        <span className="ui-recorder-log__tools">
          <button type="button" onClick={onClear}>清空</button>
          <button type="button" onClick={onToggle}>收起</button>
        </span>
      </div>
      <div ref={bodyRef} className="ui-recorder-log__body">
        {logs.length ? (
          logs.map((line) => (
            <div key={line.id} className={`ui-recorder-log__line ui-recorder-log__line--${line.level}`}>
              <span className="ui-recorder-log__time">{line.time}</span>
              <span className="ui-recorder-log__msg">{line.message}</span>
            </div>
          ))
        ) : (
          <div className="ui-recorder-log__empty">等待录制操作…</div>
        )}
      </div>
    </div>
  )
}

export function formatRecorderLogTime(date = new Date()) {
  return date.toLocaleTimeString('zh-CN', { hour12: false })
}

export function describeRecorderStep(step: {
  action: string
  value?: string | null
  page_url?: string | null
  selector?: Record<string, unknown> | null
  meta?: Record<string, unknown>
  step_order?: number
}) {
  // lazy import avoided — keep log line short
  const meta = step.meta as { name?: string } | undefined
  if (meta?.name?.trim()) return `录制: ${meta.name.trim()}`
  const action = (step.action || '').toLowerCase()
  if (action === 'goto' || action === 'navigate') {
    const url = step.value || step.page_url || ''
    return url ? `录制: 打开 ${url}` : '录制: 打开页面'
  }
  const sel = step.selector as { selector?: string; by?: string } | undefined
  const target = step.value || sel?.selector || step.page_url || ''
  const suffix = target ? ` · ${String(target).slice(0, 80)}` : ''
  return `录制: ${step.action}${suffix}`
}
