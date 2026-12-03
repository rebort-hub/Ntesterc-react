import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolbarButton } from '@/components/core/toolbar'
import { UiAutoRecorderAPI } from '@/api/uitest'
import type { UiRecorderStep } from '@/api/uitest/types'
import toast from '@/utils/core/toast'
import { RecorderBrowserPanel, type BrowserTabInfo, type RecorderConnectionMode } from './RecorderBrowserPanel'
import { formatStepDescription, recorderActionLabel } from './recorderStepDisplay'

export type DebugStepStatus = 'idle' | 'passed' | 'failed' | 'running' | 'skipped'

interface RecorderDebugPanelProps {
  sessionKey: string
  steps: UiRecorderStep[]
  startUrl: string
  captureSource: string
  connectionMode: RecorderConnectionMode
  embedRunning: boolean
  previewAgentId: number | null
  embedPreviewUrl: string
  browserUrl?: string
  browserTabs?: BrowserTabInfo[]
  activeBrowserTab?: number
  onBrowserStateChange?: (state: {
    url: string
    screenshot: string
    tabs: BrowserTabInfo[]
    activeTabIndex: number
  }) => void
  initialStepId?: number | null
  onLog?: (message: string, level?: 'info' | 'success' | 'error' | 'warning') => void
}

function unwrapResult<T>(res: unknown): T {
  const r = res as { data?: T }
  return (r?.data ?? res) as T
}

export function RecorderDebugPanel({
  sessionKey,
  steps,
  startUrl,
  captureSource,
  connectionMode,
  embedRunning,
  previewAgentId,
  embedPreviewUrl,
  browserUrl = '',
  browserTabs = [],
  activeBrowserTab = 0,
  onBrowserStateChange,
  initialStepId,
  onLog,
}: RecorderDebugPanelProps) {
  const [started, setStarted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [debugIndex, setDebugIndex] = useState(0)
  const [statusText, setStatusText] = useState('未开始')
  const [breakpoints, setBreakpoints] = useState<Set<number>>(() => new Set())
  const [stepStatus, setStepStatus] = useState<Record<number, DebugStepStatus>>({})
  const [previewUrl, setPreviewUrl] = useState('')
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const stopRef = useRef(false)

  const sortedSteps = useMemo(
    () => [...steps].sort((a, b) => a.step_order - b.step_order),
    [steps],
  )

  useEffect(() => {
    if (!initialStepId || !sortedSteps.length) return
    const idx = sortedSteps.findIndex((s) => s.id === initialStepId)
    if (idx >= 0) {
      setSelectedIndex(idx)
      setDebugIndex(idx)
    }
  }, [initialStepId, sortedSteps])

  const canDebug = captureSource === 'server_embed' && sortedSteps.length > 0

  const applyScreenshot = (shot?: string) => {
    if (shot?.startsWith('data:')) setPreviewUrl(shot)
  }

  const applyBrowserState = (data: Record<string, unknown>) => {
    const shot = String(data.screenshot || '')
    if (shot.startsWith('data:')) setPreviewUrl(shot)
    onBrowserStateChange?.({
      url: String(data.url || ''),
      screenshot: shot,
      tabs: (data.tabs as BrowserTabInfo[] | undefined) ?? [],
      activeTabIndex: Number(data.active_tab_index ?? 0),
    })
  }

  const setStepState = (stepId: number, status: DebugStepStatus) => {
    setStepStatus((prev) => ({ ...prev, [stepId]: status }))
  }

  const toggleBreakpoint = (order: number) => {
    setBreakpoints((prev) => {
      const next = new Set(prev)
      if (next.has(order)) next.delete(order)
      else next.add(order)
      return next
    })
  }

  const startDebug = async (): Promise<boolean> => {
    if (!canDebug) {
      toast.warning('请使用「服务端注入」录制并有步骤后再调试')
      return false
    }
    setBusy(true)
    stopRef.current = false
    setStepStatus({})
    const startIndex = initialStepId
      ? Math.max(0, sortedSteps.findIndex((s) => s.id === initialStepId))
      : 0
    const nextIndex = startIndex >= 0 ? startIndex : 0
    setDebugIndex(nextIndex)
    setSelectedIndex(nextIndex)
    setStatusText('启动中…')
    try {
      await UiAutoRecorderAPI.debugReset(sessionKey)
      const res = await UiAutoRecorderAPI.debugStart(sessionKey, {
        url: startUrl.trim() || null,
      })
      const data = unwrapResult<Record<string, unknown>>(res)
      applyBrowserState(data)
      setStarted(true)
      setStatusText(`已启动 · 0 / ${sortedSteps.length}`)
      onLog?.(String(data.message ?? '调试浏览器已就绪'), 'success')
      toast.success('调试已启动')
      return true
    } catch (error) {
      setStatusText('启动失败')
      toast.error(error instanceof Error ? error.message : '启动调试失败')
      return false
    } finally {
      setBusy(false)
    }
  }

  const runIndex = selectedIndex ?? debugIndex

  const debugStep = async () => {
    if (!canDebug || busy) return
    setBusy(true)
    try {
      if (!started) {
        const ok = await startDebug()
        if (!ok) return
      }
      if (stopRef.current) return
      const passed = await executeAt(runIndex)
      const next = runIndex + 1
      setDebugIndex(next)
      setSelectedIndex(next < sortedSteps.length ? next : null)
      setStatusText(`已执行 ${Math.min(next, sortedSteps.length)} / ${sortedSteps.length}`)
      if (passed && next >= sortedSteps.length) setStatusText('执行完毕')
    } finally {
      setBusy(false)
    }
  }

  const debugSelectedStep = async () => {
    if (!canDebug || busy || selectedIndex === null) return
    setBusy(true)
    try {
      if (!started) {
        const ok = await startDebug()
        if (!ok) return
      }
      if (stopRef.current) return
      setDebugIndex(selectedIndex)
      const passed = await executeAt(selectedIndex)
      setStatusText(
        passed
          ? `步骤 ${sortedSteps[selectedIndex]?.step_order ?? selectedIndex + 1} 执行成功`
          : `步骤 ${sortedSteps[selectedIndex]?.step_order ?? selectedIndex + 1} 执行失败`,
      )
    } finally {
      setBusy(false)
    }
  }

  const executeAt = useCallback(
    async (index: number): Promise<boolean> => {
      const step = sortedSteps[index]
      if (!step) return true
      setStepState(step.id, 'running')
      try {
        const res = await UiAutoRecorderAPI.debugExecuteStep(sessionKey, step.id)
        const data = unwrapResult<{
          result?: {
            passed?: boolean
            detail?: string
            screenshot?: string
            healed?: boolean
            url?: string
            tabs?: BrowserTabInfo[]
            active_tab_index?: number
          }
        }>(res)
        const result = data.result ?? {}
        applyScreenshot(result.screenshot)
        if (result.url || result.screenshot || result.tabs) {
          applyBrowserState({
            url: result.url,
            screenshot: result.screenshot,
            tabs: result.tabs ?? browserTabs,
            active_tab_index: result.active_tab_index ?? activeBrowserTab,
          })
        }
        const ok = !!result.passed
        setStepState(step.id, ok ? 'passed' : 'failed')
        onLog?.(
          `${ok ? '✓' : '✗'} 步骤 ${step.step_order} ${formatStepDescription(step)}${result.detail ? ` · ${result.detail}` : ''}`,
          ok ? 'success' : 'error',
        )
        if (!ok) toast.warning(result.detail || '步骤执行失败')
        return ok
      } catch (error) {
        setStepState(step.id, 'failed')
        const msg = error instanceof Error ? error.message : '执行失败'
        onLog?.(`✗ 步骤 ${step.step_order} ${msg}`, 'error')
        toast.error(msg)
        return false
      }
    },
    [activeBrowserTab, browserTabs, onLog, sessionKey, sortedSteps],
  )

  const runFrom = async (fromIndex: number, respectBreakpoints: boolean) => {
    if (busy) return
    if (!started) {
      const ok = await startDebug()
      if (!ok) return
    }
    setBusy(true)
    stopRef.current = false
    let idx = fromIndex
    while (idx < sortedSteps.length) {
      if (stopRef.current) {
        setStatusText('已停止')
        break
      }
      if (respectBreakpoints && breakpoints.has(sortedSteps[idx].step_order)) {
        setDebugIndex(idx)
        setStatusText(`断点 · 待执行 ${idx + 1} / ${sortedSteps.length}`)
        onLog?.(`⏸ 命中断点，暂停于步骤 ${sortedSteps[idx].step_order}`, 'warning')
        break
      }
      setDebugIndex(idx)
      setStatusText(`执行中 ${idx + 1} / ${sortedSteps.length}`)
      const ok = await executeAt(idx)
      idx += 1
      setDebugIndex(idx)
      setStatusText(`已执行 ${idx} / ${sortedSteps.length}`)
      if (!ok) break
      if (idx >= sortedSteps.length) {
        setStatusText('执行完毕')
        toast.success('全部步骤执行完毕')
      }
    }
    setBusy(false)
  }

  const debugStop = async () => {
    stopRef.current = true
    setStatusText('已停止')
    try {
      await UiAutoRecorderAPI.debugStop(sessionKey)
    } catch {
      /* ignore */
    }
    onLog?.('⏹ 用户停止调试', 'warning')
  }

  const debugReset = async () => {
    stopRef.current = false
    setDebugIndex(0)
    setSelectedIndex(0)
    setStepStatus({})
    setStatusText('已重置')
    try {
      const res = await UiAutoRecorderAPI.debugReset(sessionKey)
      const data = unwrapResult<Record<string, unknown>>(res)
      applyBrowserState(data)
    } catch {
      /* ignore */
    }
  }

  const stepStatusTag = (step: UiRecorderStep) => {
    const st = stepStatus[step.id]
    if (st === 'passed') return <span className="ui-recorder-debug__tag ui-recorder-debug__tag--success">成功</span>
    if (st === 'failed') return <span className="ui-recorder-debug__tag ui-recorder-debug__tag--failed">失败</span>
    if (st === 'running') return <span className="ui-recorder-debug__tag ui-recorder-debug__tag--running">执行中</span>
    return null
  }

  const currentHighlightIndex = selectedIndex ?? debugIndex

  return (
    <div className="ui-recorder-debug">
      <div className="ui-recorder-debug__toolbar">
        <ToolbarButton action="enable" disabled={!canDebug || busy} onClick={() => void startDebug()}>
          开始调试
        </ToolbarButton>
        <ToolbarButton action="action" disabled={!started || busy} onClick={() => void debugStep()}>
          单步
        </ToolbarButton>
        <ToolbarButton
          action="action"
          disabled={!started || busy || selectedIndex === null}
          onClick={() => void debugSelectedStep()}
        >
          执行选中
        </ToolbarButton>
        <ToolbarButton action="action" disabled={!started || busy} onClick={() => void runFrom(runIndex, true)}>
          继续
        </ToolbarButton>
        <ToolbarButton action="action" disabled={!started || busy} onClick={() => void runFrom(runIndex, false)}>
          运行全部
        </ToolbarButton>
        <ToolbarButton action="delete" disabled={!started} onClick={() => void debugStop()}>
          停止
        </ToolbarButton>
        <ToolbarButton action="refresh" disabled={!started} onClick={() => void debugReset()}>
          重置
        </ToolbarButton>
        <span className="ui-recorder-debug__status">{statusText}</span>
      </div>

      {!canDebug ? (
        <p className="ui-auto-page__hint ui-recorder-debug__hint">
          步骤调试依赖服务端注入浏览器（Playwright）。Chrome 扩展 / Codegen 模式请先将步骤「采纳到编排」或导入为用例后再调试。
        </p>
      ) : null}

      <div className="ui-recorder-studio ui-recorder-studio--case">
        <div className="ui-recorder-studio__steps-panel">
          <div className="ui-recorder-studio__panel-head">
            <h4>步骤</h4>
            <span className="ui-auto-page__hint">点击步骤选中 · 圆点设断点</span>
          </div>
          <div className="ui-recorder-studio__timeline-scroll">
            <div className="ui-recorder-debug__steps">
              {sortedSteps.map((step, index) => (
                <div
                  key={step.id}
                  role="button"
                  tabIndex={0}
                  className={`ui-recorder-debug__step${index === currentHighlightIndex && started ? ' is-current' : ''}${
                    selectedIndex === index ? ' is-selected' : ''
                  }${stepStatus[step.id] === 'failed' ? ' is-failed' : ''}${
                    stepStatus[step.id] === 'passed' ? ' is-passed' : ''
                  }`}
                  onClick={() => setSelectedIndex(index)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setSelectedIndex(index)
                    }
                  }}
                >
                  <button
                    type="button"
                    className={`ui-recorder-debug__bp${breakpoints.has(step.step_order) ? ' is-on' : ''}`}
                    title="断点"
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleBreakpoint(step.step_order)
                    }}
                  />
                  <span className="ui-recorder-debug__status-col">{stepStatusTag(step)}</span>
                  <span className="ui-recorder-action-card__order">{step.step_order}</span>
                  <span
                    className={`ui-recorder-action-card__type ui-recorder-action-card__type--${(step.action || 'click').replace(/[^a-z0-9_-]/gi, '')}`}
                  >
                    {recorderActionLabel(step.action)}
                  </span>
                  <span className="ui-recorder-debug__desc" title={formatStepDescription(step)}>
                    {formatStepDescription(step)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="ui-recorder-studio__preview-wrap">
          <RecorderBrowserPanel
            sessionKey={sessionKey}
            connectionMode={connectionMode}
            embedRunning={embedRunning || started}
            agentId={previewAgentId}
            fallbackImageUrl={previewUrl || embedPreviewUrl || null}
            browserUrl={browserUrl}
            tabs={browserTabs}
            activeTabIndex={activeBrowserTab}
            onBrowserStateChange={onBrowserStateChange}
            title="浏览器画面"
            subtitle="调试执行后实时刷新 · 可切换标签与导航"
            className="ui-recorder-studio__preview"
            interactive={false}
            floatable
          />
        </div>
      </div>
    </div>
  )
}
