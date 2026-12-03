import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { UiAutoRecorderAPI } from '@/api/uitest'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { ToolbarButton } from '@/components/core/toolbar'
import type { UiRecorderSession, UiRecorderStep } from '@/api/uitest/types'
import {
  IconCopy,
  IconDownload,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import type { PreviewInteractionMode } from '../components/AgentPreviewPanel'
import { RecorderBrowserPanel, type BrowserTabInfo, type RecorderConnectionMode } from './RecorderBrowserPanel'
import { UiAutoAgentAPI } from '@/api/uitest'
import type { UiAutoAgent } from '@/api/uitest/types'
import { UiAutomationPageShell } from '../components/UiAutomationPageShell'
import { useUiAutomationProjectScope } from '../hooks/useUiAutomationProjectScope'
import { runStatusTone, uiRecorderSessionStatusLabel, unwrapPageItems } from '../utils'
import { PlaywrightCodegenPanel } from './PlaywrightCodegenPanel'
import { ElementCaptureDialog } from './ElementCaptureDialog'
import { RecorderStepEditDialog } from './RecorderStepEditDialog'
import {
  describeRecorderStep,
  formatRecorderLogTime,
  RecorderExecutionLog,
  type RecorderLogEntry,
} from './RecorderExecutionLog'
import { formatStepDescription, recorderActionLabel } from './recorderStepDisplay'
import {
  capturedElementToSelector,
  exportRecorderSteps,
  parseImportedStepsFile,
  stepToSelector,
  type CapturedPageElement,
} from './recorderStepIo'
import { ServerEmbedPanel, type ServerEmbedPanelHandle } from './ServerEmbedPanel'
import { RecorderCommandsPanel } from './RecorderCommandsPanel'
import { RecorderDebugPanel } from './RecorderDebugPanel'
import { saveRecorderOrchestratorDraft } from './recorderDraft'
import { isValidRecorderStartUrl } from './recorderUrl'
import { RecorderPluginDialog } from './RecorderPluginDialog'
import { RecorderSettingsDialog, type RecorderSettingsTab } from './RecorderSettingsDialog'
import { loadRecorderSettings, type RecorderSettings } from './recorderSettings'
import { RecorderContextBar, RecorderToolbar } from './RecorderToolbar'
import {
  BROWSER_CAPTURE_SOURCES,
  buildRecorderExtensionConfig,
  type BrowserCaptureSource,
} from './recorderConfig'
import {
  modeGuideSteps,
  normalizeRecorderMode,
  RECORDER_MODE_MAP,
  type RecorderMode,
  type RecorderToolbarAction,
} from './recorderTypes'

function modeLabel(mode?: string | null) {
  const key = normalizeRecorderMode(mode)
  return RECORDER_MODE_MAP[key].shortLabel
}

export default function UiAutomationRecorderPage() {
  const navigate = useNavigate()
  const scope = useUiAutomationProjectScope()
  const [recorderMode, setRecorderMode] = useState<RecorderMode>('browser')
  const [captureSource, setCaptureSource] = useState<BrowserCaptureSource>('chrome_extension')
  const [loading, setLoading] = useState(false)
  const [sessions, setSessions] = useState<UiRecorderSession[]>([])
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [steps, setSteps] = useState<UiRecorderStep[]>([])
  const [stepsLoading, setStepsLoading] = useState(false)
  const [label, setLabel] = useState('浏览器录制会话')
  const [startUrl, setStartUrl] = useState('')
  const [targetObject, setTargetObject] = useState('')
  const [appPath, setAppPath] = useState('')
  const [importOpen, setImportOpen] = useState(false)
  const [importName, setImportName] = useState('')
  const [selectedStep, setSelectedStep] = useState<UiRecorderStep | null>(null)
  const [commandsOpen, setCommandsOpen] = useState(false)
  const [pluginOpen, setPluginOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<RecorderSettingsTab>('record')
  const [recorderSettings, setRecorderSettings] = useState<RecorderSettings>(() => loadRecorderSettings(null))
  const [creating, setCreating] = useState(false)
  const [previewAgentId, setPreviewAgentId] = useState<number | null>(null)
  const [embedConnectionMode, setEmbedConnectionMode] = useState<RecorderConnectionMode>('server')
  const [embedRunning, setEmbedRunning] = useState(false)
  const [embedPreviewUrl, setEmbedPreviewUrl] = useState('')
  const [browserUrl, setBrowserUrl] = useState('')
  const [browserTabs, setBrowserTabs] = useState<BrowserTabInfo[]>([])
  const [activeBrowserTab, setActiveBrowserTab] = useState(0)
  const [previewAgent, setPreviewAgent] = useState<UiAutoAgent | null>(null)
  const [previewInteraction, setPreviewInteraction] = useState<PreviewInteractionMode>('record')
  const [pickMode, setPickMode] = useState(false)
  const [stepEditOpen, setStepEditOpen] = useState(false)
  const [stepEditSaving, setStepEditSaving] = useState(false)

  useEffect(() => {
    stepEditOpenRef.current = stepEditOpen
  }, [stepEditOpen])
  const [captureDialogOpen, setCaptureDialogOpen] = useState(false)
  const [pickCapture, setPickCapture] = useState<{
    screenshot: string
    elements: CapturedPageElement[]
    viewport: { width: number; height: number; dpr?: number }
    url?: string
  } | null>(null)
  const [embedStopping, setEmbedStopping] = useState(false)
  const [quickValueOpen, setQuickValueOpen] = useState(false)
  const [quickValueAction, setQuickValueAction] = useState<'fill' | 'assert'>('fill')
  const [quickValueText, setQuickValueText] = useState('')
  const [pendingQuickSelector, setPendingQuickSelector] = useState<Record<string, unknown> | null>(null)
  const [quickStepSaving, setQuickStepSaving] = useState(false)
  const importJsonRef = useRef<HTMLInputElement>(null)
  const embedPanelRef = useRef<ServerEmbedPanelHandle>(null)
  const knownStepIdsRef = useRef<Set<number>>(new Set())
  const stepEditOpenRef = useRef(false)
  const [logOpen, setLogOpen] = useState(true)
  const [execLogs, setExecLogs] = useState<RecorderLogEntry[]>([])
  const [workbenchTab, setWorkbenchTab] = useState<'record' | 'debug'>('record')
  const [debugFocusStepId, setDebugFocusStepId] = useState<number | null>(null)

  const appendLog = useCallback((message: string, level: RecorderLogEntry['level'] = 'info') => {
    setExecLogs((prev) => [
      ...prev.slice(-199),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        time: formatRecorderLogTime(),
        level,
        message,
      },
    ])
  }, [])

  const modeDef = RECORDER_MODE_MAP[recorderMode]

  useEffect(() => {
    setLabel(modeDef.defaultSessionLabel)
  }, [recorderMode, modeDef.defaultSessionLabel])

  const loadSessions = useCallback(async () => {
    if (!scope.projectId) {
      setSessions([])
      return
    }
    setLoading(true)
    try {
      const res = await UiAutoRecorderAPI.listSessions(scope.projectId)
      setSessions(unwrapPageItems<UiRecorderSession>(res))
    } catch {
      setSessions([])
    } finally {
      setLoading(false)
    }
  }, [scope.projectId])

  const filteredSessions = useMemo(
    () =>
      sessions.filter((s) => normalizeRecorderMode(s.recorder_type) === recorderMode),
    [sessions, recorderMode],
  )

  const loadSteps = useCallback(async (sessionKey: string, silent = false, baseline = false) => {
    if (!silent) setStepsLoading(true)
    try {
      const res = await UiAutoRecorderAPI.listSteps(sessionKey)
      const items = unwrapPageItems<UiRecorderStep>(res)
      const fresh = items.filter((s) => !knownStepIdsRef.current.has(s.id))
      if (fresh.length && !baseline) {
        fresh.forEach((step) => appendLog(describeRecorderStep(step), 'success'))
      }
      knownStepIdsRef.current = new Set(items.map((s) => s.id))
      setSteps(items)
      setSelectedStep((prev) => {
        if (!prev) return items[items.length - 1] ?? null
        if (stepEditOpenRef.current) return prev
        return items.find((s) => s.id === prev.id) ?? items[items.length - 1] ?? null
      })
    } catch {
      setSteps([])
      setSelectedStep(null)
    } finally {
      if (!silent) setStepsLoading(false)
    }
  }, [appendLog])

  useEffect(() => {
    void loadSessions()
  }, [loadSessions])

  useEffect(() => {
    knownStepIdsRef.current = new Set()
    setExecLogs([])
    if (activeKey) {
      appendLog('已切换录制会话，等待步骤同步…', 'info')
      void loadSteps(activeKey, false, true)
    } else {
      setSteps([])
      setSelectedStep(null)
    }
  }, [activeKey, loadSteps, appendLog])

  useEffect(() => {
    if (!filteredSessions.some((s) => s.session_key === activeKey)) {
      setActiveKey(filteredSessions[0]?.session_key ?? null)
    }
  }, [filteredSessions, activeKey])

  const activeSession = filteredSessions.find((s) => s.session_key === activeKey) ?? null
  const isRecording = activeSession?.session_status === 'active'
  const modeImplemented = modeDef.implemented

  useEffect(() => {
    if (!activeSession?.capture_source) return
    const source = activeSession.capture_source
    if (source === 'chrome_extension' || source === 'playwright_codegen' || source === 'server_embed') {
      setCaptureSource(source)
    }
  }, [activeSession?.capture_source, activeSession?.session_key])

  useEffect(() => {
    setRecorderSettings(loadRecorderSettings(scope.projectId))
  }, [scope.projectId])

  useEffect(() => {
    if (!activeKey || !modeImplemented) return
    if (captureSource === 'playwright_codegen') return
    // Chrome 扩展：仅会话处于 active 时拉取扩展推送的步骤
    if (captureSource === 'chrome_extension' && !isRecording) return
    // 服务端注入：必须已点「开始录制」(embedRunning)，避免仅创建会话就空转轮询
    if (captureSource === 'server_embed' && !embedRunning) return
    const intervalMs = Math.min(30000, Math.max(1000, recorderSettings.record.syncIntervalSec * 1000))
    const timer = window.setInterval(() => {
      if (stepEditOpenRef.current) return
      void loadSteps(activeKey, true)
    }, intervalMs)
    return () => window.clearInterval(timer)
  }, [
    activeKey,
    isRecording,
    embedRunning,
    modeImplemented,
    captureSource,
    loadSteps,
    recorderSettings.record.syncIntervalSec,
  ])

  useEffect(() => {
    if (!previewAgentId) {
      setPreviewAgent(null)
      return
    }
    void (async () => {
      try {
        const res = await UiAutoAgentAPI.detailAgent(previewAgentId)
        const data = (res as { data?: UiAutoAgent })?.data ?? (res as UiAutoAgent)
        setPreviewAgent(data)
      } catch {
        setPreviewAgent(null)
      }
    })()
  }, [previewAgentId])

  useEffect(() => {
    if (embedRunning) {
      setPreviewInteraction('record')
      setPickMode(false)
      appendLog('● 录制中，请在右侧浏览器画面操作（点击画面可反控录制）', 'warning')
    }
  }, [embedRunning, appendLog])

  const pointerReady = captureSource === 'server_embed' && embedRunning && Boolean(activeKey)
  const previewViewport = useMemo(
    () => ({
      w: previewAgent?.viewport_width || 1440,
      h: previewAgent?.viewport_height || 900,
    }),
    [previewAgent?.viewport_height, previewAgent?.viewport_width],
  )

  const createSession = async () => {
    if (!scope.projectId) return
    if (!modeImplemented) {
      toast.info(`${modeDef.label}能力预留中，可先通过「指令」查看编排步骤定义`)
      return
    }
    setCreating(true)
    try {
      const res = await UiAutoRecorderAPI.createSession({
        project_id: scope.projectId,
        label: label.trim() || modeDef.defaultSessionLabel,
        recorder_type: recorderMode,
        capture_source: captureSource,
        start_url: startUrl.trim() || null,
        target_meta: {
          object: targetObject.trim(),
          app_path: appPath.trim(),
        },
      })
      const session = (res as { data?: UiRecorderSession })?.data ?? (res as UiRecorderSession)
      toast.success('录制会话已创建')
      await loadSessions()
      if (session?.session_key) setActiveKey(session.session_key)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建会话失败')
    } finally {
      setCreating(false)
    }
  }

  const closeSession = async (sessionKey: string) => {
    try {
      await UiAutoRecorderAPI.closeSession(sessionKey)
      toast.success('会话已关闭')
      await loadSessions()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '关闭失败')
    }
  }

  const adoptToOrchestrator = async () => {
    if (!activeKey || !scope.projectId) {
      toast.warning('请先选择录制会话')
      return
    }
    if (!steps.length) {
      toast.warning('暂无步骤可采纳')
      return
    }
    try {
      const res = await UiAutoRecorderAPI.exportFlow(activeKey)
      const data = (res as { data?: Record<string, unknown> })?.data ?? res
      const flowData = String((data as { flow_data?: string }).flow_data || '')
      const stepsJson = String((data as { steps_json?: string }).steps_json || '')
      if (!flowData) {
        toast.error('导出编排失败')
        return
      }
      saveRecorderOrchestratorDraft({
        projectId: scope.projectId,
        sessionKey: activeKey,
        label: activeSession?.label || label || '录制草稿',
        baseUrl: startUrl.trim() || activeSession?.start_url || undefined,
        flow_data: flowData,
        steps_json: stepsJson,
      })
      toast.success('已载入编排草稿，可在编排页继续编辑并保存为用例')
      navigate(`/uitest/orchestrator?draft=recorder&projectId=${scope.projectId}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '采纳失败')
    }
  }

  const importAsCase = async () => {
    if (!activeKey || !importName.trim()) {
      toast.warning('请输入用例名称')
      return
    }
    try {
      const res = await UiAutoRecorderAPI.importSteps(activeKey, {
        import_all: true,
        case_name: importName.trim(),
        case_code: `REC-${Date.now()}`,
        base_url: startUrl.trim() || activeSession?.start_url || null,
      })
      const data = (res as { data?: { case?: { id?: number } } })?.data ?? res
      toast.success('已导入为用例')
      setImportOpen(false)
      setImportName('')
      const caseId = (data as { case?: { id?: number } }).case?.id
      if (caseId) navigate(`/uitest/orchestrator?caseId=${caseId}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导入失败')
    }
  }

  const extensionConfig = useMemo(() => {
    if (!activeSession) return null
    return buildRecorderExtensionConfig(activeSession, startUrl)
  }, [activeSession, startUrl])

  const copyConfig = async () => {
    if (!extensionConfig) return
    const config = JSON.stringify(extensionConfig, null, 2)
    try {
      await navigator.clipboard.writeText(config)
      toast.success('已复制扩展配置 JSON')
    } catch {
      toast.error('复制失败')
    }
  }

  const handleToolbarAction = (action: RecorderToolbarAction) => {
    switch (action) {
      case 'start':
        void createSession()
        break
      case 'element':
        navigate('/uitest/element')
        break
      case 'param':
        navigate('/uitest/case', { state: { tab: 'ai-param' } })
        break
      case 'logs':
        navigate('/uitest/execution')
        break
      case 'record-settings':
        setSettingsTab('record')
        setSettingsOpen(true)
        break
      case 'playback-settings':
        setSettingsTab('playback')
        setSettingsOpen(true)
        break
      case 'plugin':
        setPluginOpen(true)
        break
      case 'commands':
        setCommandsOpen(true)
        break
      case 'ai-commands':
        navigate('/uitest/case', { state: { tab: 'ai-orchestrate' } })
        break
      default:
        break
    }
  }

  const sessionColumns = useMemo<DataColumn<UiRecorderSession>[]>(
    () => [
      { title: '标签', dataIndex: 'label', ellipsis: true, render: (v?: string | null) => v || '—' },
      {
        title: '类型',
        width: 72,
        render: (_: unknown, row) => modeLabel(row.recorder_type),
      },
      {
        title: '状态',
        dataIndex: 'session_status',
        width: 88,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>{uiRecorderSessionStatusLabel(v)}</Tag>
        ),
      },
      { title: '步骤', dataIndex: 'step_count', width: 56 },
      {
        ...buildOpColumn(160),
        render: (_: unknown, row) =>
          buildRowActions(row, [
            { key: 'select', label: '查看', onClick: () => setActiveKey(row.session_key) },
            ...(row.session_status === 'active' && normalizeRecorderMode(row.recorder_type) === 'browser'
              ? [{ key: 'close', label: '关闭', onClick: () => void closeSession(row.session_key) }]
              : []),
            {
              key: 'delete',
              label: '删除',
              onClick: async () => {
                try {
                  await UiAutoRecorderAPI.deleteSession(row.session_key)
                  toast.success('已删除')
                  if (activeKey === row.session_key) setActiveKey(null)
                  await loadSessions()
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : '删除失败')
                }
              },
            },
          ]),
      },
    ],
    [activeKey, loadSessions],
  )

  const guideSteps = modeGuideSteps(recorderMode)

  const exportStepsJson = () => {
    exportRecorderSteps(steps, activeSession?.label || activeKey || '')
    toast.success('已导出步骤 JSON')
  }

  const importStepsJson = () => {
    importJsonRef.current?.click()
  }

  const onImportJsonFile = async (file: File) => {
    try {
      const text = await file.text()
      const parsed = parseImportedStepsFile(text)
      toast.success(`已解析 ${parsed.length} 步（请通过导入为用例写入平台）`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导入失败')
    }
  }

  const captureElements = async () => {
    if (!activeKey) {
      toast.warning('请先选择录制会话')
      return
    }
    if (captureSource !== 'server_embed') {
      toast.info('元素拾取需使用「服务端注入」并已启动录制')
      return
    }
    if (pointerReady) {
      setPickMode((v) => {
        const next = !v
        setPreviewInteraction(next ? 'pick' : 'record')
        toast.info(next ? '拾取模式：点击右侧画面上的元素' : '已切换为点击录制模式')
        return next
      })
      return
    }
    try {
      const res = await UiAutoRecorderAPI.captureEmbedElements(activeKey)
      const data = (res as { data?: typeof pickCapture })?.data ?? res
      if (!data || !(data as { elements?: unknown[] }).elements?.length) {
        toast.warning('未抓取到元素')
        return
      }
      const payload = data as NonNullable<typeof pickCapture>
      setPickCapture(payload)
      setCaptureDialogOpen(true)
      appendLog(`抓取到 ${(data as { elements?: unknown[] }).elements?.length ?? 0} 个页面元素`, 'success')
      toast.success('已抓取页面元素，可在弹窗中查看并存入元素库')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '抓取失败')
    }
  }

  const pushQuickStep = useCallback(
    async (
      action: 'click' | 'fill' | 'assert',
      selector: Record<string, unknown>,
      value?: string,
    ) => {
      if (!activeKey) {
        toast.warning('请先选择录制会话')
        return
      }
      setQuickStepSaving(true)
      try {
        const label =
          action === 'click'
            ? '点击'
            : action === 'fill'
              ? `输入 ${value || ''}`.trim()
              : `断言 ${value || ''}`.trim()
        await UiAutoRecorderAPI.pushSteps(activeKey, [
          {
            action: action === 'fill' ? 'fill' : action,
            selector,
            value: value ?? null,
            page_url: pickCapture?.url || activeSession?.start_url || startUrl.trim() || null,
            meta: { source: 'manual_quick', name: label },
          },
        ])
        appendLog(`手动添加步骤：${label}`, 'success')
        toast.success(`已添加${action === 'click' ? '点击' : action === 'fill' ? '输入' : '断言'}步骤`)
        await loadSteps(activeKey)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '添加步骤失败')
      } finally {
        setQuickStepSaving(false)
      }
    },
    [activeKey, activeSession?.start_url, appendLog, loadSteps, pickCapture?.url, startUrl],
  )

  const beginQuickStep = useCallback(
    (action: 'click' | 'fill' | 'assert', selector: Record<string, unknown> | null) => {
      if (!selector) {
        toast.warning('请先选中步骤或在抓取弹窗中选择元素')
        return
      }
      if (action === 'click') {
        void pushQuickStep('click', selector)
        return
      }
      setQuickValueAction(action)
      setPendingQuickSelector(selector)
      setQuickValueText(action === 'fill' ? '测试文本' : '')
      setQuickValueOpen(true)
    },
    [pushQuickStep],
  )

  const onCaptureGenerateStep = useCallback(
    (action: 'click' | 'fill' | 'assert', element: CapturedPageElement) => {
      beginQuickStep(action, capturedElementToSelector(element))
    },
    [beginQuickStep],
  )

  const startEmbedRecording = async () => {
    if (!isValidRecorderStartUrl(startUrl)) {
      toast.warning('请先填写有效的起始网址（如 https://example.com）后再开始录制')
      return
    }
    try {
      await embedPanelRef.current?.startRecording()
    } catch {
      /* toast handled in panel */
    }
  }

  const stopEmbedRecording = async () => {
    setEmbedStopping(true)
    try {
      await embedPanelRef.current?.stopRecording()
      setPickMode(false)
      setPreviewInteraction('record')
      setEmbedPreviewUrl('')
      setBrowserUrl('')
      setBrowserTabs([])
      setActiveBrowserTab(0)
    } catch {
      /* toast handled in panel */
    } finally {
      setEmbedStopping(false)
    }
  }

  const handlePreviewPointer = async (evt: {
    x: number
    y: number
    viewportWidth: number
    viewportHeight: number
  }) => {
    if (!activeKey || !pointerReady) return
    const action = pickMode ? 'pick' : 'click'
    try {
      const res = await UiAutoRecorderAPI.embedPointer(activeKey, {
        action,
        x: evt.x,
        y: evt.y,
        viewport_width: evt.viewportWidth,
        viewport_height: evt.viewportHeight,
      })
      const data = (res as { data?: Record<string, unknown> })?.data ?? res
      const shot = String((data as { screenshot?: string }).screenshot || '')
      const url = String((data as { url?: string }).url || '')
      if (shot) setEmbedPreviewUrl(shot)
      if (url) setBrowserUrl(url)
      const tabs = (data as { tabs?: BrowserTabInfo[] }).tabs
      if (tabs?.length) {
        setBrowserTabs(tabs)
        setActiveBrowserTab(Number((data as { active_tab_index?: number }).active_tab_index ?? 0))
      }
      if (action === 'pick') {
        appendLog(`拾取元素 (${evt.x}, ${evt.y})`, 'info')
        const picked = (data as { picked?: { by?: string; selector?: string; text?: string } }).picked
        if (picked?.selector) {
          appendLog(`拾取: ${picked.by || 'css'} · ${picked.selector}`, 'success')
          toast.success(`拾取: ${picked.by || 'css'} · ${picked.selector}`)
        } else if ((data as { queued?: boolean }).queued) {
          appendLog('拾取指令已下发到 Agent', 'info')
          toast.info('拾取指令已下发，请稍候刷新步骤')
        }
      } else {
        appendLog(`画面点击反控 (${evt.x}, ${evt.y})`, 'info')
        if ((data as { queued?: boolean }).queued) {
          appendLog('点击已下发，等待步骤同步', 'info')
          toast.info('点击已下发，步骤将自动同步')
        }
      }
      window.setTimeout(() => {
        if (activeKey) void loadSteps(activeKey, true)
      }, action === 'click' ? 1200 : 2000)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '画面反控失败')
    }
  }

  const saveStepEdit = async (payload: { action: string; selectorJson: string; value: string }) => {
    if (!activeKey || !selectedStep) return
    let selector: Record<string, unknown> = {}
    try {
      selector = JSON.parse(payload.selectorJson) as Record<string, unknown>
    } catch {
      toast.error('定位器 JSON 格式不正确')
      return
    }
    setStepEditSaving(true)
    try {
      await UiAutoRecorderAPI.updateStep(activeKey, selectedStep.id, {
        action: payload.action,
        selector,
        value: payload.value,
      })
      toast.success('步骤已更新')
      setStepEditOpen(false)
      await loadSteps(activeKey)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setStepEditSaving(false)
    }
  }

  const deleteStep = async (step: UiRecorderStep, event?: MouseEvent) => {
    event?.stopPropagation()
    if (!activeKey) return
    try {
      await UiAutoRecorderAPI.deleteStep(activeKey, step.id)
      if (selectedStep?.id === step.id) setSelectedStep(null)
      toast.success('已删除步骤')
      await loadSteps(activeKey)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '删除失败')
    }
  }

  const clearAllSteps = async () => {
    if (!activeKey || !steps.length) return
    try {
      await UiAutoRecorderAPI.clearSteps(activeKey)
      setSelectedStep(null)
      knownStepIdsRef.current = new Set()
      toast.success('已清空步骤')
      await loadSteps(activeKey)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '清空失败')
    }
  }

  const runSingleStep = (step: UiRecorderStep, event?: MouseEvent) => {
    event?.stopPropagation()
    if (captureSource !== 'server_embed') {
      toast.info('单步验证请切换到「调试」页；扩展/Codegen 模式可先采纳到编排')
      setWorkbenchTab('debug')
      setDebugFocusStepId(step.id)
      return
    }
    setDebugFocusStepId(step.id)
    setWorkbenchTab('debug')
  }

  const renderStepTimeline = () => (
    <div className="ui-recorder-studio__timeline-scroll">
      <div className="ui-recorder-workbench__timeline ui-recorder-studio__timeline">
        {stepsLoading && !steps.length ? (
          <div className="ui-auto-page__empty">加载步骤…</div>
        ) : steps.length ? (
          steps.map((step) => (
            <div
              key={step.id}
              className={`ui-recorder-step-row${selectedStep?.id === step.id ? ' is-active' : ''}`}
            >
              <button
                type="button"
                className="ui-recorder-step-row__main"
                onClick={() => setSelectedStep(step)}
                onDoubleClick={() => {
                  setSelectedStep(step)
                  setStepEditOpen(true)
                }}
                title="双击编辑定位与备选"
              >
                <span className="ui-recorder-action-card__order">{step.step_order}</span>
                <span
                  className={`ui-recorder-action-card__type ui-recorder-action-card__type--${(step.action || 'click').replace(/[^a-z0-9_-]/gi, '')}`}
                >
                  {recorderActionLabel(step.action)}
                </span>
                <span className="ui-recorder-step-row__desc" title={formatStepDescription(step)}>
                  {formatStepDescription(step)}
                </span>
              </button>
              <div className="ui-recorder-step-row__actions">
                <Button
                  size="sm"
                  variant="bordered"
                  colors="primary"
                  onClick={(e) => runSingleStep(step, e)}
                >
                  执行
                </Button>
                <Button
                  size="sm"
                  variant="bordered"
                  colors="primary"
                  disabled
                  title="停止单步回放（接入中）"
                  onClick={(e) => e.stopPropagation()}
                >
                  停止
                </Button>
                <button
                  type="button"
                  className="ui-recorder-step-row__delete"
                  title="删除步骤"
                  onClick={(e) => void deleteStep(step, e)}
                >
                  <IconX size={14} />
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="ui-auto-page__empty">
            {captureSource === 'chrome_extension'
              ? '等待 Chrome 扩展推送录制步骤…'
              : captureSource === 'playwright_codegen'
                ? '粘贴 codegen 脚本并导入'
                : '启动服务端注入录制后同步步骤'}
          </div>
        )}
      </div>
    </div>
  )

  return (
    <UiAutomationPageShell
      scope={scope}
      hint="浏览器录制支持 Chrome 扩展与 Playwright codegen 双通道；视觉/桌面类型与编排步骤已预留。"
      onRefresh={() => void loadSessions()}
      primaryAction={{
        label: modeImplemented ? '创建会话' : '预留类型',
        onClick: () => void createSession(),
        disabled: creating,
      }}
      extra={
        activeSession && modeImplemented ? (
          <>
            <ToolbarButton action="refresh" onClick={() => activeKey && void loadSteps(activeKey)}>
              <IconRefresh size={16} />
              刷新步骤
            </ToolbarButton>
            {recorderMode === 'browser' && steps.length > 0 ? (
              <ToolbarButton action="create" onClick={() => setImportOpen(true)}>
                导入为用例
              </ToolbarButton>
            ) : null}
          </>
        ) : null
      }
    >
      <RecorderToolbar
        mode={recorderMode}
        onModeChange={setRecorderMode}
        onAction={handleToolbarAction}
        starting={creating}
      />

      {recorderMode !== 'browser' ? (
        <RecorderContextBar
          mode={recorderMode}
          startUrl={startUrl}
          targetObject={targetObject}
          appPath={appPath}
          onStartUrlChange={setStartUrl}
          onTargetObjectChange={setTargetObject}
          onAppPathChange={setAppPath}
        />
      ) : null}

      {!modeImplemented ? (
        <div className="ui-recorder-reserved content-card">
          <h3>{modeDef.label} · 能力预留</h3>
          <p>{modeDef.description}</p>
          <p className="ui-auto-page__hint">
            编排器已定义相关步骤类型，执行引擎与录制采集将在后续版本接入。您可先使用「指令」查看步骤清单，或在编排器中手动编排。
          </p>
          <div className="ui-recorder-reserved__actions">
            <Button variant="bordered" colors="primary" onClick={() => setCommandsOpen(true)}>
              查看预留指令
            </Button>
            <Button variant="bordered" colors="primary" onClick={() => navigate('/uitest/orchestrator')}>
              打开编排器
            </Button>
          </div>
        </div>
      ) : (
        <div className="ui-recorder-page">
        <input
          ref={importJsonRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void onImportJsonFile(file)
            e.target.value = ''
          }}
        />
        <div className="ui-recorder-capture-tabs ui-recorder-capture-tabs--compact">
          {BROWSER_CAPTURE_SOURCES.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`ui-recorder-capture-tabs__tab${captureSource === item.key ? ' is-active' : ''}`}
              onClick={() => setCaptureSource(item.key)}
            >
              <strong>{item.label}</strong>
              <span>{item.description}</span>
            </button>
          ))}
        </div>
        <div className="ui-recorder-workbench ui-recorder-workbench--studio ui-recorder-workbench--case">
          <aside className="ui-recorder-workbench__aside content-card ui-recorder-workbench__aside--compact">
            <div className="ui-recorder-workbench__aside-head">
              <h3>{modeDef.shortLabel}录制会话</h3>
              <Input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="会话标签"
                className="ui-recorder-workbench__label-input"
              />
            </div>
            <AppTable
              rowKey="session_key"
              loading={loading}
              columns={sessionColumns}
              dataSource={filteredSessions}
              onRowClick={(row) => setActiveKey(row.session_key)}
              pagination={false}
            />
          </aside>

          <section className="ui-recorder-workbench__main content-card ui-recorder-workbench__main--studio">
            <div className="ui-recorder-case-toolbar">
              <div className="ui-recorder-case-toolbar__meta">
                <h3>录制工作台</h3>
                <span className="ui-auto-page__hint">
                  {activeSession
                    ? `${activeSession.label || activeSession.session_key} · ${steps.length} 步`
                    : '请选择左侧会话或创建会话'}
                </span>
                {embedRunning ? (
                  <span className="ui-recorder-recording-badge">● 录制中，请在右侧浏览器画面操作</span>
                ) : null}
              </div>
              <label className="ui-recorder-case-toolbar__url">
                <span>网址{captureSource === 'server_embed' ? <em className="ui-recorder-case-toolbar__required">*</em> : null}</span>
                <Input
                  value={startUrl}
                  onChange={(e) => setStartUrl(e.target.value)}
                  placeholder="https://example.com/login"
                  className={`ui-recorder-case-toolbar__url-field${
                    captureSource === 'server_embed' && startUrl.trim() && !isValidRecorderStartUrl(startUrl)
                      ? ' is-invalid'
                      : ''
                  }`}
                />
              </label>
              <div className="ui-recorder-case-toolbar__actions">
                {captureSource === 'server_embed' ? (
                  <>
                    <ToolbarButton
                      action="enable"
                      disabled={embedRunning || !activeKey || !isValidRecorderStartUrl(startUrl)}
                      onClick={() => void startEmbedRecording()}
                    >
                      <IconPlayerPlay size={14} />
                      开始录制
                    </ToolbarButton>
                    <ToolbarButton
                      action="delete"
                      disabled={!embedRunning || embedStopping}
                      onClick={() => void stopEmbedRecording()}
                    >
                      <IconPlayerStop size={14} />
                      停止录制
                    </ToolbarButton>
                  </>
                ) : null}
                {activeSession && captureSource === 'chrome_extension' ? (
                  <ToolbarButton action="action" onClick={() => void copyConfig()}>
                    <IconCopy size={16} />
                    复制扩展配置
                  </ToolbarButton>
                ) : null}
                <ToolbarButton
                  action={pickMode ? 'enable' : 'disable'}
                  disabled={!pointerReady && (!activeKey || captureSource !== 'server_embed')}
                  onClick={() => void captureElements()}
                >
                  {pickMode ? '拾取中…' : '抓取元素'}
                </ToolbarButton>
                <ToolbarButton
                  action="action"
                  disabled={!activeKey || !steps.length}
                  onClick={() => setWorkbenchTab('debug')}
                >
                  调试
                </ToolbarButton>
                <ToolbarButton action="action" onClick={() => navigate('/uitest/execution')}>
                  <IconPlayerPlay size={14} />
                  执行
                </ToolbarButton>
                <ToolbarButton action="import" disabled={!steps.length} onClick={importStepsJson}>
                  <IconUpload size={14} />
                  导入 JSON
                </ToolbarButton>
                <ToolbarButton action="export" disabled={!steps.length} onClick={exportStepsJson}>
                  <IconDownload size={14} />
                  导出 JSON
                </ToolbarButton>
              </div>
            </div>

            <div className="ui-recorder-workbench__body">
              {captureSource === 'playwright_codegen' ? (
                <details className="ui-recorder-codegen-collapse">
                  <summary>Codegen 脚本导入</summary>
                  <PlaywrightCodegenPanel
                    sessionKey={activeKey}
                    startUrl={startUrl.trim() || activeSession?.start_url || ''}
                    onImported={() => activeKey && void loadSteps(activeKey)}
                    compact
                  />
                </details>
              ) : null}

              {captureSource === 'server_embed' ? (
                <ServerEmbedPanel
                  ref={embedPanelRef}
                  sessionKey={activeKey}
                  startUrl={startUrl.trim() || activeSession?.start_url || ''}
                  onPolled={() => {
                    if (activeKey && !stepEditOpenRef.current) void loadSteps(activeKey, true)
                  }}
                  onAgentIdChange={setPreviewAgentId}
                  onEmbedModeChange={setEmbedConnectionMode}
                  onEmbedRunningChange={setEmbedRunning}
                  onPreviewImageChange={setEmbedPreviewUrl}
                  onBrowserStateChange={(state) => {
                    if (state.url) setBrowserUrl(state.url)
                    if (state.screenshot) setEmbedPreviewUrl(state.screenshot)
                    setBrowserTabs(state.tabs)
                    setActiveBrowserTab(state.activeTabIndex)
                  }}
                  compact
                  hideActions
                  pollIntervalMs={recorderSettings.record.syncIntervalSec * 1000}
                  onLog={(msg, level) => appendLog(msg, level ?? 'info')}
                />
              ) : null}

              {!activeKey ? (
                <div className="ui-auto-page__empty">创建或选择录制会话后开始同步步骤</div>
              ) : (
                <>
                  <div className="ui-recorder-workbench-tabs">
                    <button
                      type="button"
                      className={`ui-recorder-workbench-tabs__tab${workbenchTab === 'record' ? ' is-active' : ''}`}
                      onClick={() => setWorkbenchTab('record')}
                    >
                      录制
                    </button>
                    <button
                      type="button"
                      className={`ui-recorder-workbench-tabs__tab${workbenchTab === 'debug' ? ' is-active' : ''}`}
                      onClick={() => setWorkbenchTab('debug')}
                    >
                      调试
                    </button>
                  </div>
                  {workbenchTab === 'debug' ? (
                    <RecorderDebugPanel
                      sessionKey={activeKey}
                      steps={steps}
                      startUrl={startUrl.trim() || activeSession?.start_url || ''}
                      captureSource={captureSource}
                      connectionMode={embedConnectionMode}
                      embedRunning={embedRunning}
                      previewAgentId={previewAgentId}
                      embedPreviewUrl={embedPreviewUrl}
                      browserUrl={browserUrl}
                      browserTabs={browserTabs}
                      activeBrowserTab={activeBrowserTab}
                      onBrowserStateChange={(state) => {
                        if (state.url) setBrowserUrl(state.url)
                        if (state.screenshot) setEmbedPreviewUrl(state.screenshot)
                        setBrowserTabs(state.tabs)
                        setActiveBrowserTab(state.activeTabIndex)
                      }}
                      initialStepId={debugFocusStepId}
                      onLog={(msg, level) => appendLog(msg, level ?? 'info')}
                    />
                  ) : (
                    <div className="ui-recorder-studio ui-recorder-studio--case">
                      <div className="ui-recorder-studio__steps-panel">
                        <div className="ui-recorder-studio__panel-head">
                          <h4>已录制操作</h4>
                          <span className="ui-auto-page__hint">双击可编辑 · 执行将跳转调试页</span>
                        </div>
                        <div className="ui-recorder-quick-actions">
                          <span className="ui-auto-page__hint">基于选中步骤：</span>
                          <Button
                            size="sm"
                            variant="bordered"
                            colors="primary"
                            disabled={!selectedStep || quickStepSaving}
                            onClick={() => beginQuickStep('click', selectedStep ? stepToSelector(selectedStep) : null)}
                          >
                            点击
                          </Button>
                          <Button
                            size="sm"
                            variant="bordered"
                            colors="primary"
                            disabled={!selectedStep || quickStepSaving}
                            onClick={() => beginQuickStep('fill', selectedStep ? stepToSelector(selectedStep) : null)}
                          >
                            输入
                          </Button>
                          <Button
                            size="sm"
                            variant="bordered"
                            colors="primary"
                            disabled={!selectedStep || quickStepSaving}
                            onClick={() => beginQuickStep('assert', selectedStep ? stepToSelector(selectedStep) : null)}
                          >
                            断言
                          </Button>
                        </div>
                        {renderStepTimeline()}
                        <div className="ui-recorder-studio__steps-foot">
                          <Button
                            size="sm"
                            variant="bordered"
                            colors="primary"
                            disabled={!steps.length}
                            onClick={() => void adoptToOrchestrator()}
                          >
                            采纳到编排
                          </Button>
                          <Button
                            size="sm"
                            variant="bordered"
                            colors="primary"
                            disabled={!steps.length}
                            onClick={() => setImportOpen(true)}
                          >
                            保存为用例
                          </Button>
                          <Button
                            size="sm"
                            variant="bordered"
                            colors="primary"
                            disabled={!steps.length}
                            onClick={exportStepsJson}
                          >
                            导出 JSON
                          </Button>
                          <Button
                            size="sm"
                            variant="bordered"
                            colors="primary"
                            disabled={!steps.length}
                            onClick={() => void clearAllSteps()}
                          >
                            <IconTrash size={14} />
                            清空
                          </Button>
                        </div>
                      </div>
                      {captureSource !== 'playwright_codegen' ? (
                        <div className="ui-recorder-studio__preview-wrap">
                          <RecorderBrowserPanel
                            sessionKey={activeKey}
                            connectionMode={embedConnectionMode}
                            embedRunning={embedRunning}
                            agentId={previewAgentId}
                            fallbackImageUrl={embedPreviewUrl || null}
                            browserUrl={browserUrl}
                            tabs={browserTabs}
                            activeTabIndex={activeBrowserTab}
                            onBrowserStateChange={(state) => {
                              if (state.url) setBrowserUrl(state.url)
                              if (state.screenshot) setEmbedPreviewUrl(state.screenshot)
                              setBrowserTabs(state.tabs)
                              setActiveBrowserTab(state.activeTabIndex)
                            }}
                            title="浏览器画面"
                            subtitle="点击画面录制 · 可点「放大」浮窗操作"
                            className="ui-recorder-studio__preview"
                            interactive={pointerReady}
                            interactionMode={previewInteraction}
                            viewportWidth={previewViewport.w}
                            viewportHeight={previewViewport.h}
                            onPointer={(evt) => void handlePreviewPointer(evt)}
                            floatable
                          />
                        </div>
                      ) : (
                        <div className="ui-recorder-studio__preview-wrap ui-recorder-studio__preview-wrap--placeholder">
                          <div className="ui-recorder-studio__codegen-placeholder">
                            <h4>Codegen 模式</h4>
                            <p>在上方展开面板粘贴 Playwright 脚本并导入，步骤将显示在左侧列表。</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              <RecorderExecutionLog
                open={logOpen}
                logs={execLogs}
                onToggle={() => setLogOpen((v) => !v)}
                onClear={() => setExecLogs([])}
              />
            </div>

            <details className="ui-recorder-guide-collapse">
              <summary>配置指南</summary>
              <ol className="ui-recorder-workbench__steps">
                {guideSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </details>
          </section>
        </div>
        </div>
      )}

      <Dialog hideFooter open={importOpen} onOpenChange={setImportOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">导入为用例</h3>
          <FormField name="用例名称" required>
            <Input value={importName} onChange={(e) => setImportName(e.target.value)} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <DialogClose asChild>
              <Button size="sm" variant="bordered" colors="primary">取消</Button>
            </DialogClose>
            <Button size="sm" colors="primary" onClick={() => void importAsCase()}>
              导入并进入编排
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog hideFooter open={commandsOpen} onOpenChange={setCommandsOpen}>
        <div className="module-dialog-body ui-recorder-dialog">
          <h3 className="text-base font-semibold">编排指令 · {modeDef.shortLabel}</h3>
          <RecorderCommandsPanel mode={recorderMode} />
          <div className="flex justify-end pt-2">
            <DialogClose asChild>
              <Button size="sm" variant="bordered" colors="primary">关闭</Button>
            </DialogClose>
          </div>
        </div>
      </Dialog>

      <RecorderStepEditDialog
        open={stepEditOpen}
        step={selectedStep}
        saving={stepEditSaving}
        onOpenChange={setStepEditOpen}
        onSave={(p) => void saveStepEdit(p)}
      />

      <ElementCaptureDialog
        open={captureDialogOpen}
        onOpenChange={setCaptureDialogOpen}
        capture={pickCapture}
        projectId={scope.projectId}
        onGenerateStep={onCaptureGenerateStep}
      />

      <Dialog hideFooter open={quickValueOpen} onOpenChange={setQuickValueOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">
            {quickValueAction === 'fill' ? '输入文本' : '断言文本'}
          </h3>
          <FormField name={quickValueAction === 'fill' ? '输入内容' : '期望文本'} required>
            <Input
              value={quickValueText}
              onChange={(e) => setQuickValueText(e.target.value)}
              placeholder={quickValueAction === 'fill' ? '要输入的文本' : '页面应包含的文本'}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <DialogClose asChild>
              <Button size="sm" variant="bordered" colors="primary">取消</Button>
            </DialogClose>
            <Button
              size="sm"
              colors="primary"
              disabled={quickStepSaving || !pendingQuickSelector}
              onClick={() => {
                if (!pendingQuickSelector) return
                void pushQuickStep(quickValueAction, pendingQuickSelector, quickValueText).then(() => {
                  setQuickValueOpen(false)
                  setPendingQuickSelector(null)
                })
              }}
            >
              生成步骤
            </Button>
          </div>
        </div>
      </Dialog>

      <RecorderSettingsDialog
        open={settingsOpen}
        projectId={scope.projectId}
        initialTab={settingsTab}
        onOpenChange={setSettingsOpen}
        onSaved={setRecorderSettings}
      />

      <RecorderPluginDialog open={pluginOpen} onOpenChange={setPluginOpen} />
    </UiAutomationPageShell>
  )
}
