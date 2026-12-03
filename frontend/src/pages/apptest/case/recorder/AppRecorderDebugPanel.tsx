import { useCallback, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { IconPlayerStop } from '@tabler/icons-react'
import type { AppRecorderStep } from '@/api/apptest/types'
import Tag from '@ntestercui/Tag'
import { ToolbarButton } from '@/components/core/toolbar'
import toast from '@/utils/core/toast'
import { appRecorderActionLabel, describeAppRecorderStep } from './recorderStepDisplay'

export type AppDebugStepStatus = 'idle' | 'passed' | 'failed' | 'running'

interface AppRecorderDebugPanelProps {
  steps: AppRecorderStep[]
  selectedStepId: number | null
  deviceReady: boolean
  onSelectStep: (id: number) => void
  onRunStep: (stepId: number) => Promise<boolean>
  onAfterRun?: () => Promise<void>
  onResetResults?: () => void
  running: boolean
  stepStatus: Record<number, AppDebugStepStatus>
  setStepStatus: Dispatch<SetStateAction<Record<number, AppDebugStepStatus>>>
}

export function AppRecorderDebugPanel({
  steps,
  selectedStepId,
  deviceReady,
  onSelectStep,
  onRunStep,
  onAfterRun,
  onResetResults,
  running,
  stepStatus,
  setStepStatus,
}: AppRecorderDebugPanelProps) {
  const [started, setStarted] = useState(false)
  const [statusText, setStatusText] = useState('未开始')
  const stopRef = useRef(false)

  const sortedSteps = useMemo(
    () => [...steps].sort((a, b) => a.step_order - b.step_order),
    [steps],
  )

  const selectedIndex = useMemo(() => {
    if (selectedStepId == null) return -1
    return sortedSteps.findIndex((s) => s.id === selectedStepId)
  }, [selectedStepId, sortedSteps])

  const canDebug = deviceReady && sortedSteps.length > 0

  const runOne = useCallback(
    async (stepId: number) => {
      setStepStatus((prev) => ({ ...prev, [stepId]: 'running' }))
      const ok = await onRunStep(stepId)
      setStepStatus((prev) => ({ ...prev, [stepId]: ok ? 'passed' : 'failed' }))
      await onAfterRun?.()
      return ok
    },
    [onAfterRun, onRunStep, setStepStatus],
  )

  const startDebug = () => {
    if (!canDebug) {
      toast.warning('请选择 Android 设备、占用云真机会话并录制步骤后再调试')
      return
    }
    stopRef.current = false
    setStarted(true)
    setStatusText('调试已就绪')
    if (selectedStepId == null && sortedSteps[0]) {
      onSelectStep(sortedSteps[0].id)
    }
  }

  const debugStop = () => {
    stopRef.current = true
    setStarted(false)
    setStatusText('已停止')
  }

  const debugReset = () => {
    stopRef.current = false
    setStarted(false)
    setStepStatus({})
    onResetResults?.()
    setStatusText('已重置')
    if (sortedSteps[0]) onSelectStep(sortedSteps[0].id)
  }

  const debugSelected = async () => {
    if (!started || selectedStepId == null) return
    setStatusText(`执行步骤 #${selectedIndex + 1}`)
    await runOne(selectedStepId)
    setStatusText('步骤执行完成')
  }

  const runFrom = async (fromIndex: number, stopOnFail: boolean) => {
    if (!started) return
    for (let i = fromIndex; i < sortedSteps.length; i += 1) {
      if (stopRef.current) break
      const step = sortedSteps[i]
      onSelectStep(step.id)
      setStatusText(`执行 ${i + 1}/${sortedSteps.length}`)
      const ok = await runOne(step.id)
      if (stopOnFail && !ok) break
    }
    setStatusText(stopRef.current ? '已停止' : '执行结束')
  }

  const stepTag = (step: AppRecorderStep) => {
    const st = stepStatus[step.id]
    if (st === 'passed') return <Tag size="sm" colors="success" bordered>成功</Tag>
    if (st === 'failed') return <Tag size="sm" colors="danger" bordered>失败</Tag>
    if (st === 'running') return <Tag size="sm" colors="warning" bordered>执行中</Tag>
    return null
  }

  return (
    <div className="app-recorder-debug">
      <div className="app-recorder-debug__toolbar">
        <ToolbarButton action="enable" disabled={!canDebug || running} onClick={() => startDebug()}>
          开始调试
        </ToolbarButton>
        <ToolbarButton action="action" disabled={!started || running} onClick={() => void debugSelected()}>
          执行选中
        </ToolbarButton>
        <ToolbarButton
          action="action"
          disabled={!started || running}
          onClick={() => void runFrom(selectedIndex >= 0 ? selectedIndex : 0, true)}
        >
          继续
        </ToolbarButton>
        <ToolbarButton
          action="action"
          disabled={!started || running}
          onClick={() => void runFrom(selectedIndex >= 0 ? selectedIndex : 0, false)}
        >
          运行全部
        </ToolbarButton>
        <ToolbarButton action="delete" disabled={!started} onClick={() => debugStop()}>
          <IconPlayerStop size={14} />
          停止
        </ToolbarButton>
        <ToolbarButton action="refresh" disabled={running} onClick={() => debugReset()}>
          重置
        </ToolbarButton>
        <span className="app-recorder-debug__status">{statusText}</span>
      </div>

      {!canDebug ? (
        <p className="text-description text-sm app-recorder-debug__hint">
          单步调试通过云真机 Agent / 本机 ADB 执行步骤。请先在上方选择设备并占用会话，再保存会话设置。
        </p>
      ) : null}

      <div className="app-recorder-debug__studio">
        <div className="app-recorder-debug__steps-panel">
          <div className="app-recorder-debug__panel-head">
            <h4>步骤</h4>
            <span className="text-description text-xs">点击选中 · 中间为设备画面 · 右侧为结果</span>
          </div>
          <div className="app-recorder-debug__steps-scroll">
            {sortedSteps.map((step, index) => (
              <button
                key={step.id}
                type="button"
                className={`app-recorder-debug__step${selectedStepId === step.id ? ' is-selected' : ''}${
                  started && selectedStepId === step.id ? ' is-current' : ''
                }${stepStatus[step.id] === 'failed' ? ' is-failed' : ''}${
                  stepStatus[step.id] === 'passed' ? ' is-passed' : ''
                }`}
                onClick={() => onSelectStep(step.id)}
              >
                <span className="app-recorder-workbench__step-order">{index + 1}</span>
                <span className="app-recorder-debug__step-status">{stepTag(step)}</span>
                <span className="app-recorder-workbench__step-type">{appRecorderActionLabel(step.action)}</span>
                <span className="app-recorder-debug__step-desc">{describeAppRecorderStep(step)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
