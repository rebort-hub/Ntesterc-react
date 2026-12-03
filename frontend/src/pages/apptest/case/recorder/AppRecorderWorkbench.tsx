import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IconArrowDown,
  IconArrowUp,
  IconCursorText,
  IconPencil,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconTarget,
  IconTrash,
  IconUpload,
  IconLayersLinked,
  IconX,
} from '@tabler/icons-react'
import { AppAutoDeviceAPI, AppAutoRecorderAPI } from '@/api/apptest'
import { fetchAppDeviceScreenshot } from '@/api/apptest/device-cloud'
import type {
  AppAutoDevice,
  AppRecorderCapturePayload,
  AppRecorderDebugExecuteResult,
  AppRecorderSession,
  AppRecorderStep,
  AppRecorderStepUpdatePayload,
} from '@/api/apptest/types'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { ToolbarButton } from '@/components/core/toolbar'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { unwrapData, unwrapPageItems } from '../../utils'
import { AppRecorderDevicePanel, type CapturedControlEvent } from './AppRecorderDevicePanel'
import { AppRecorderDebugPanel, type AppDebugStepStatus } from './AppRecorderDebugPanel'
import { AppRecorderDebugResults } from './AppRecorderDebugResults'
import {
  AppRecorderElementPickDialog,
  type ElementPickSelection,
} from './AppRecorderElementPickDialog'
import { AppRecorderStepEditDialog } from './AppRecorderStepEditDialog'
import { saveAppRecorderOrchestratorDraft } from './recorderDraft'
import { appRecorderActionLabel, describeAppRecorderStep } from './recorderStepDisplay'
import type { useAppAutomationProjectScope } from '../../hooks/useAppAutomationProjectScope'

type Scope = ReturnType<typeof useAppAutomationProjectScope>

const SESSION_STATUS: Record<string, string> = {
  active: '进行中',
  closed: '已关闭',
  expired: '已过期',
}

interface AppRecorderWorkbenchProps {
  scope: Scope
}

export function AppRecorderWorkbench({ scope }: AppRecorderWorkbenchProps) {
  const navigate = useNavigate()
  const projectId = scope.projectId!

  const [sessions, setSessions] = useState<AppRecorderSession[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [steps, setSteps] = useState<AppRecorderStep[]>([])
  const [stepsLoading, setStepsLoading] = useState(false)
  const [devices, setDevices] = useState<AppAutoDevice[]>([])
  const [label, setLabel] = useState('APP 录制会话')
  const [packageName, setPackageName] = useState('')
  const [deviceId, setDeviceId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importName, setImportName] = useState('')
  const [importCode, setImportCode] = useState('')
  const [workMode, setWorkMode] = useState<'record' | 'debug'>('record')
  const [pickMode, setPickMode] = useState(false)
  const [pickDialogOpen, setPickDialogOpen] = useState(false)
  const [editStep, setEditStep] = useState<AppRecorderStep | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [selectedRecordStepId, setSelectedRecordStepId] = useState<number | null>(null)
  const [selectedDebugStepId, setSelectedDebugStepId] = useState<number | null>(null)
  const [debugResultsByStep, setDebugResultsByStep] = useState<
    Record<number, AppRecorderDebugExecuteResult>
  >({})
  const [debugStepStatus, setDebugStepStatus] = useState<Record<number, AppDebugStepStatus>>({})
  const [debugRunning, setDebugRunning] = useState(false)
  const [debugPreviewUrl, setDebugPreviewUrl] = useState<string | null>(null)
  const [savingSession, setSavingSession] = useState(false)

  const activeSession = useMemo(
    () => sessions.find((s) => s.session_key === activeKey) ?? null,
    [activeKey, sessions],
  )

  const recording = Boolean(activeSession?.recording)

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === deviceId) ?? null,
    [deviceId, devices],
  )

  const loadDevices = useCallback(async () => {
    try {
      const res = await AppAutoDeviceAPI.listDevice({ project_id: projectId, page_no: 1, page_size: 100 })
      setDevices(unwrapPageItems<AppAutoDevice>(res))
    } catch {
      setDevices([])
    }
  }, [projectId])

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true)
    try {
      const res = await AppAutoRecorderAPI.listSessions(projectId)
      const list = unwrapData<AppRecorderSession[]>(res) ?? (Array.isArray(res) ? res : [])
      setSessions(list)
      if (!activeKey && list[0]?.session_key) setActiveKey(list[0].session_key)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载会话失败')
    } finally {
      setSessionsLoading(false)
    }
  }, [activeKey, projectId])

  const loadSteps = useCallback(async () => {
    if (!activeKey) {
      setSteps([])
      return
    }
    setStepsLoading(true)
    try {
      const res = await AppAutoRecorderAPI.listSteps(activeKey)
      const list = unwrapData<AppRecorderStep[]>(res) ?? (Array.isArray(res) ? res : [])
      setSteps(list)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载步骤失败')
    } finally {
      setStepsLoading(false)
    }
  }, [activeKey])

  useEffect(() => {
    void loadDevices()
    void loadSessions()
  }, [loadDevices, loadSessions])

  useEffect(() => {
    void loadSteps()
  }, [loadSteps])

  useEffect(() => {
    if (!steps.length) {
      setSelectedRecordStepId(null)
      return
    }
    if (selectedRecordStepId == null || !steps.some((s) => s.id === selectedRecordStepId)) {
      setSelectedRecordStepId(steps[0].id)
    }
  }, [steps, selectedRecordStepId])

  useEffect(() => {
    if (!activeSession) return
    if (activeSession.label) setLabel(activeSession.label)
    if (activeSession.package_name) setPackageName(activeSession.package_name)
    if (activeSession.device_id) setDeviceId(activeSession.device_id)
  }, [activeSession?.session_key])

  const createSession = async () => {
    setCreating(true)
    try {
      const res = await AppAutoRecorderAPI.createSession({
        project_id: projectId,
        label: label.trim() || 'APP 录制会话',
        package_name: packageName.trim() || undefined,
        device_id: deviceId ?? undefined,
        platform: 'android',
        capture_source: 'device_mirror',
      })
      const row = unwrapData<AppRecorderSession>(res) ?? (res as AppRecorderSession)
      toast.success('录制会话已创建')
      await loadSessions()
      if (row?.session_key) setActiveKey(row.session_key)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建失败')
    } finally {
      setCreating(false)
    }
  }

  const toggleRecording = async () => {
    if (!activeKey) return
    try {
      if (recording) {
        await AppAutoRecorderAPI.stopRecording(activeKey)
        toast.success('已停止录制')
      } else {
        await AppAutoRecorderAPI.startRecording(activeKey)
        toast.success('已开始录制，设备上的操作将写入步骤列表')
      }
      await loadSessions()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '操作失败')
    }
  }

  const onControlCaptured = useCallback(
    async (event: CapturedControlEvent) => {
      if (!activeKey || !recording) return
      try {
        const payload: AppRecorderCapturePayload = {
          action: event.captureAction,
          x: event.x,
          y: event.y,
          x2: event.x2,
          y2: event.y2,
          duration: event.duration,
          text: event.text,
          packageName: packageName.trim() || undefined,
        }
        const res = await AppAutoRecorderAPI.captureEvent(activeKey, payload)
        const data = unwrapData<{ captured?: boolean }>(res)
        if (data?.captured !== false) await loadSteps()
      } catch {
        /* capture is best-effort */
      }
    },
    [activeKey, loadSteps, packageName, recording],
  )

  const clearSteps = async () => {
    if (!activeKey) return
    try {
      await AppAutoRecorderAPI.clearSteps(activeKey)
      toast.success('已清空步骤')
      await loadSteps()
      await loadSessions()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '清空失败')
    }
  }

  const adoptToOrchestrator = async () => {
    if (!activeKey) return
    try {
      const res = await AppAutoRecorderAPI.exportFlow(activeKey)
      const data = unwrapData<{
        flow_data: string
        steps_json: string
        package_name?: string
      }>(res)
      if (!data?.flow_data) throw new Error('导出失败')
      saveAppRecorderOrchestratorDraft({
        projectId,
        sessionKey: activeKey,
        label: label || '录制会话',
        package_name: data.package_name || packageName,
        flow_data: data.flow_data,
        steps_json: data.steps_json,
      })
      navigate(`/apptest/orchestrator?draft=recorder&projectId=${projectId}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '采纳失败')
    }
  }

  const importAsCase = async () => {
    if (!activeKey) return
    try {
      const res = await AppAutoRecorderAPI.importAsCase(activeKey, {
        import_all: true,
        case_name: importName.trim() || undefined,
        case_code: importCode.trim() || undefined,
        package_name: packageName.trim() || undefined,
      })
      const data = unwrapData<{ case?: { id?: number } }>(res)
      setImportOpen(false)
      toast.success('已保存为用例')
      if (data?.case?.id) {
        navigate(`/apptest/orchestrator?caseId=${data.case.id}`)
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导入失败')
    }
  }

  const saveSessionSettings = async () => {
    if (!activeKey) return
    setSavingSession(true)
    try {
      await AppAutoRecorderAPI.patchSession(activeKey, {
        label: label.trim() || undefined,
        package_name: packageName.trim() || undefined,
        device_id: deviceId ?? undefined,
      })
      toast.success('会话设置已保存')
      await loadSessions()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSavingSession(false)
    }
  }

  const deleteStep = async (stepId: number) => {
    if (!activeKey) return
    try {
      await AppAutoRecorderAPI.deleteStep(activeKey, stepId)
      await loadSteps()
      await loadSessions()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '删除失败')
    }
  }

  const moveStep = async (index: number, direction: -1 | 1) => {
    if (!activeKey) return
    const target = index + direction
    if (target < 0 || target >= steps.length) return
    const next = [...steps]
    const [row] = next.splice(index, 1)
    next.splice(target, 0, row)
    try {
      await AppAutoRecorderAPI.reorderSteps(activeKey, { step_ids: next.map((s) => s.id) })
      await loadSteps()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '排序失败')
    }
  }

  const saveStepEdit = async (stepId: number, payload: AppRecorderStepUpdatePayload) => {
    if (!activeKey) return
    await AppAutoRecorderAPI.updateStep(activeKey, stepId, payload)
    toast.success('步骤已更新')
    await loadSteps()
  }

  const refreshDebugPreview = useCallback(async () => {
    if (!deviceId) return
    try {
      const res = await fetchAppDeviceScreenshot(deviceId)
      const data = unwrapData<{ image?: string; format?: string }>(res)
      if (data?.image) {
        const fmt = data.format === 'png' ? 'png' : 'jpeg'
        setDebugPreviewUrl(`data:image/${fmt};base64,${data.image}`)
      }
    } catch {
      /* 预览刷新失败时仍保留推流画面 */
    }
  }, [deviceId])

  const runDebugStep = async (stepId: number): Promise<boolean> => {
    if (!activeKey) return false
    setDebugRunning(true)
    try {
      const res = await AppAutoRecorderAPI.debugExecuteStep(activeKey, {
        step_id: stepId,
        device_id: deviceId ?? undefined,
      })
      const data = unwrapData<AppRecorderDebugExecuteResult>(res)
      if (data) {
        setDebugResultsByStep((prev) => ({ ...prev, [stepId]: data }))
        if (data.ok) toast.success('步骤执行成功')
        else toast.error(data.detail || '步骤执行失败')
        return data.ok
      }
      return false
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '调试失败')
      return false
    } finally {
      setDebugRunning(false)
    }
  }

  const appendTapFromPick = async (selection: ElementPickSelection, x?: number, y?: number) => {
    if (!activeKey) return
    const locator =
      x != null && y != null
        ? { locator_type: 'coordinates', x, y }
        : { locator_type: selection.locator_type, locator_value: selection.locator_value }
    try {
      await AppAutoRecorderAPI.pushSteps(activeKey, {
        steps: [
          {
            action: 'tap',
            locator,
            meta: {
              name: '点击元素',
              source: x != null ? 'pick_point' : 'pick_tree',
            },
          },
        ],
      })
      toast.success('已添加点击步骤')
      await loadSteps()
      await loadSessions()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '添加步骤失败')
    }
  }

  const onPickCoordinate = async (x: number, y: number) => {
    if (!deviceId) return
    try {
      const res = await AppAutoRecorderAPI.pickDeviceElement(deviceId, x, y)
      const data = unwrapData<{
        found?: boolean
        locator_type?: string
        locator_value?: string
        element?: ElementPickSelection['element']
      }>(res)
      if (data?.found && data.locator_value) {
        await appendTapFromPick({
          locator_type: data.locator_type || 'id',
          locator_value: data.locator_value,
          element: data.element || {},
        })
      } else {
        await appendTapFromPick(
          { locator_type: 'coordinates', locator_value: '', element: {} },
          x,
          y,
        )
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '拾取失败')
    }
  }

  const addWaitStep = async () => {
    if (!activeKey) return
    try {
      await AppAutoRecorderAPI.pushSteps(activeKey, {
        steps: [
          {
            action: 'wait',
            locator: { wait_mode: 'seconds', seconds: 2 },
            value: '2',
            meta: { name: '等待 2s', source: 'manual' },
          },
        ],
      })
      await loadSteps()
      await loadSessions()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '添加失败')
    }
  }

  const closeSession = async (sessionKey: string) => {
    try {
      await AppAutoRecorderAPI.closeSession(sessionKey)
      toast.success('会话已关闭')
      if (activeKey === sessionKey) {
        setDebugResultsByStep({})
        setDebugStepStatus({})
      }
      await loadSessions()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '关闭失败')
    }
  }

  const deleteSession = (sessionKey: string, sessionLabel?: string) => {
    const name = sessionLabel?.trim() || '该录制会话'
    confirm({
      title: '删除录制会话',
      content: `确定删除「${name}」？关联步骤将一并删除且不可恢复。`,
      okType: 'danger',
      okText: '删除',
      onOk: async () => {
        try {
          await AppAutoRecorderAPI.deleteSession(sessionKey)
          toast.success('会话已删除')
          if (activeKey === sessionKey) {
            setActiveKey(null)
            setSteps([])
            setDebugResultsByStep({})
            setDebugStepStatus({})
          }
          await loadSessions()
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '删除失败')
        }
      },
    })
  }

  const deviceItems = devices.map((d) => ({
    id: String(d.id),
    label: `${d.name} · ${d.connection_status}`,
    value: String(d.id),
  }))

  return (
    <div className="app-recorder-workbench content-card">
      <header className="app-recorder-workbench__header">
        <div>
          <h3 className="text-base font-semibold">APP 录制工作台</h3>
          <p className="text-description mt-1 text-sm">
            选择设备并创建会话，开始录制后云真机上的点击、滑动、输入与快捷键会同步采集为步骤。
          </p>
        </div>
        <div className="app-recorder-workbench__header-actions">
          <ToolbarButton action="refresh" onClick={() => void loadSessions()}>
            刷新
          </ToolbarButton>
          <Button size="sm" colors="primary" disabled={creating} onClick={() => void createSession()}>
            新建会话
          </Button>
          <Button
            size="sm"
            variant="bordered"
            colors="primary"
            disabled={!activeKey || savingSession}
            onClick={() => void saveSessionSettings()}
          >
            保存会话设置
          </Button>
        </div>
      </header>

      <div className="app-recorder-workbench__config">
        <FormField name="会话标签">
          <Input size="sm" value={label} onChange={(e) => setLabel(e.target.value)} />
        </FormField>
        <FormField name="目标包名">
          <Input
            size="sm"
            value={packageName}
            onChange={(e) => setPackageName(e.target.value)}
            placeholder="com.example.app"
          />
        </FormField>
        <FormField name="录制设备">
          <Select
            className="app-recorder-workbench__select"
            size="sm"
            placeholder="选择在线设备"
            value={deviceId != null ? String(deviceId) : undefined}
            onValueChange={(v) => setDeviceId(Number(v))}
            items={deviceItems}
          />
        </FormField>
      </div>

      <div className={`app-recorder-workbench__body${workMode === 'debug' ? ' is-debug' : ''}`}>
        <div className="app-recorder-workbench__left">
          <div className="app-recorder-workbench__sessions-bar">
            <span className="app-recorder-workbench__sessions-label">录制会话</span>
            {sessionsLoading ? (
              <span className="text-description text-xs">加载中…</span>
            ) : !sessions.length ? (
              <span className="text-description text-xs">暂无会话</span>
            ) : (
              <div className="app-recorder-workbench__session-chips">
                {sessions.map((s) => (
                  <div
                    key={s.session_key}
                    className={`app-recorder-workbench__session-chip${activeKey === s.session_key ? ' is-active' : ''}`}
                  >
                    <button
                      type="button"
                      className="app-recorder-workbench__session-chip-main"
                      onClick={() => setActiveKey(s.session_key)}
                    >
                      <span>{s.label || s.session_key.slice(0, 8)}</span>
                      <span className="text-description text-xs">
                        {SESSION_STATUS[s.session_status] ?? s.session_status} · {s.step_count} 步
                        {s.recording ? ' · REC' : ''}
                      </span>
                    </button>
                    <div className="app-recorder-workbench__session-chip-actions">
                      {s.session_status === 'active' ? (
                        <button
                          type="button"
                          className="app-recorder-workbench__session-chip-btn is-close"
                          title="关闭会话"
                          onClick={(e) => {
                            e.stopPropagation()
                            void closeSession(s.session_key)
                          }}
                        >
                          <IconX size={14} />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="app-recorder-workbench__session-chip-btn is-delete"
                        title="删除会话"
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteSession(s.session_key, s.label)
                        }}
                      >
                        <IconTrash size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <section className="app-recorder-workbench__main">
          <div className="app-recorder-workbench__mode-tabs">
            <button
              type="button"
              className={workMode === 'record' ? 'is-active' : ''}
              onClick={() => {
                setWorkMode('record')
                setPickMode(false)
              }}
            >
              录制
            </button>
            <button
              type="button"
              className={workMode === 'debug' ? 'is-active' : ''}
              onClick={() => {
                setWorkMode('debug')
                setPickMode(false)
              }}
            >
              调试
            </button>
            {recording && workMode === 'record' ? (
              <span className="app-recorder-workbench__recording-hint">
                <span className="device-remote-control__status-dot is-on" />
                录制中 — 点击/滑动将写入步骤
              </span>
            ) : null}
          </div>
          <div className="app-recorder-workbench__toolbar">
            {workMode === 'record' ? (
            <>
            <Button
              size="sm"
              colors={recording ? 'secondary' : 'primary'}
              disabled={!activeKey || workMode !== 'record'}
              onClick={() => void toggleRecording()}
            >
              {recording ? <IconPlayerStop size={16} /> : <IconPlayerPlay size={16} />}
              {recording ? '停止录制' : '开始录制'}
            </Button>
            {recording ? (
              <Tag size="sm" colors="secondary" bordered className="app-recorder-recording-badge">
                REC
              </Tag>
            ) : null}
            <Button
              size="sm"
              variant="bordered"
              disabled={!activeKey || workMode !== 'record'}
              onClick={() => void addWaitStep()}
            >
              + 等待
            </Button>
            <Button
              size="sm"
              variant="bordered"
              disabled={!activeKey || !deviceId}
              onClick={() => setPickDialogOpen(true)}
            >
              <IconCursorText size={16} />
              控件列表
            </Button>
            <Button
              size="sm"
              variant="bordered"
              colors={pickMode ? 'primary' : undefined}
              disabled={!activeKey || !deviceId || workMode !== 'record'}
              onClick={() => setPickMode((v) => !v)}
            >
              <IconTarget size={16} />
              {pickMode ? '退出拾取' : '屏幕拾取'}
            </Button>
            <Button
              size="sm"
              variant="bordered"
              colors="primary"
              disabled={!activeKey || !steps.length}
              onClick={() => void adoptToOrchestrator()}
            >
              <IconLayersLinked size={16} />
              采纳到编排
            </Button>
            <Button
              size="sm"
              variant="bordered"
              colors="primary"
              disabled={!activeKey || !steps.length}
              onClick={() => {
                setImportName(label || '录制用例')
                setImportOpen(true)
              }}
            >
              <IconUpload size={16} />
              保存为用例
            </Button>
            <Button size="sm" variant="bordered" disabled={!activeKey} onClick={() => void loadSteps()}>
              <IconRefresh size={14} />
            </Button>
            <Button
              size="sm"
              variant="bordered"
              colors="danger"
              disabled={!activeKey || !steps.length}
              onClick={() => void clearSteps()}
            >
              <IconTrash size={14} />
            </Button>
            </>
            ) : null}
          </div>
          {workMode === 'record' ? (
            <AppRecorderDevicePanel
              device={selectedDevice}
              enabled={Boolean(activeKey)}
              recording={recording}
              pickMode={pickMode}
              showRecordingBanner={false}
              onControl={onControlCaptured}
              onPickCoordinate={onPickCoordinate}
            />
          ) : (
            <AppRecorderDebugPanel
              steps={steps}
              selectedStepId={selectedDebugStepId}
              deviceReady={Boolean(deviceId && selectedDevice?.platform === 'android')}
              onSelectStep={setSelectedDebugStepId}
              onRunStep={runDebugStep}
              onAfterRun={refreshDebugPreview}
              onResetResults={() => setDebugResultsByStep({})}
              running={debugRunning}
              stepStatus={debugStepStatus}
              setStepStatus={setDebugStepStatus}
            />
          )}
          </section>
        </div>

        {workMode === 'debug' ? (
          <div className="app-recorder-debug__preview-wrap">
            <div className="app-recorder-debug__preview-head">
              <h4>调试画面</h4>
              <span className="text-description text-xs">实时推流 · 步骤执行后自动截屏刷新</span>
            </div>
            <AppRecorderDevicePanel
              device={selectedDevice}
              enabled={Boolean(activeKey)}
              recording={false}
              allowInteraction={false}
              statusMode="debug"
            />
            {debugPreviewUrl ? (
              <img className="app-recorder-debug__shot" src={debugPreviewUrl} alt="调试截屏" />
            ) : null}
          </div>
        ) : null}

        {workMode === 'debug' ? (
          <AppRecorderDebugResults
            steps={steps}
            results={debugResultsByStep}
            selectedStepId={selectedDebugStepId}
            onSelectStep={setSelectedDebugStepId}
          />
        ) : null}

        {workMode === 'record' ? (
        <aside className="app-recorder-workbench__steps">
          <h4>步骤时间线 {steps.length ? `(${steps.length})` : ''}</h4>
          {stepsLoading ? (
            <p className="text-description text-sm">加载步骤…</p>
          ) : !steps.length ? (
            <p className="text-description text-sm">开始录制后，操作会出现在这里</p>
          ) : (
            <ol className="app-recorder-workbench__step-list">
              {steps.map((step, index) => (
                <li
                  key={step.id}
                  className={`app-recorder-workbench__step-item${selectedRecordStepId === step.id ? ' is-selected' : ''}`}
                  onClick={() => setSelectedRecordStepId(step.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setSelectedRecordStepId(step.id)
                    }
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <span className="app-recorder-workbench__step-order">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="app-recorder-workbench__step-type">
                      {appRecorderActionLabel(step.action)}
                    </div>
                    <div className="text-description truncate text-xs">{describeAppRecorderStep(step)}</div>
                  </div>
                  <div className="app-recorder-workbench__step-actions">
                    <button
                      type="button"
                      className="app-recorder-workbench__step-btn is-up"
                      title="上移"
                      disabled={index === 0}
                      onClick={(e) => {
                        e.stopPropagation()
                        void moveStep(index, -1)
                      }}
                    >
                      <IconArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="app-recorder-workbench__step-btn is-down"
                      title="下移"
                      disabled={index === steps.length - 1}
                      onClick={(e) => {
                        e.stopPropagation()
                        void moveStep(index, 1)
                      }}
                    >
                      <IconArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      className="app-recorder-workbench__step-btn is-edit"
                      title="编辑"
                      onClick={(e) => {
                        e.stopPropagation()
                        setSelectedRecordStepId(step.id)
                        setEditStep(step)
                        setEditOpen(true)
                      }}
                    >
                      <IconPencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="app-recorder-workbench__step-btn is-play"
                      title="调试"
                      onClick={(e) => {
                        e.stopPropagation()
                        setSelectedRecordStepId(step.id)
                        setSelectedDebugStepId(step.id)
                        setWorkMode('debug')
                      }}
                    >
                      <IconPlayerPlay size={14} />
                    </button>
                    <button
                      type="button"
                      className="app-recorder-workbench__step-btn is-delete"
                      title="删除"
                      onClick={(e) => {
                        e.stopPropagation()
                        void deleteStep(step.id)
                      }}
                    >
                      <IconTrash size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </aside>
        ) : null}
      </div>

      <AppRecorderStepEditDialog
        open={editOpen}
        step={editStep}
        onOpenChange={setEditOpen}
        onSave={saveStepEdit}
      />
      <AppRecorderElementPickDialog
        open={pickDialogOpen}
        deviceId={deviceId}
        onOpenChange={setPickDialogOpen}
        onPick={(sel) => void appendTapFromPick(sel)}
      />

      <Dialog
        hideFooter
        open={importOpen}
        onOpenChange={setImportOpen}
        title="保存为用例"
        footer={
          <div className="flex justify-end gap-2 px-3.5 pb-1">
            <DialogClose asChild>
              <Button size="sm" variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button size="sm" colors="primary" onClick={() => void importAsCase()}>
              确认保存
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 p-1">
          <FormField name="用例名称">
            <Input value={importName} onChange={(e) => setImportName(e.target.value)} />
          </FormField>
          <FormField name="用例编码（可选）">
            <Input value={importCode} onChange={(e) => setImportCode(e.target.value)} placeholder="自动生成" />
          </FormField>
        </div>
      </Dialog>
    </div>
  )
}
