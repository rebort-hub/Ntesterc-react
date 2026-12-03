import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useState } from 'react'
import { UiAutoAgentAPI, UiAutoBrowserRemoteAPI, UiAutoRecorderAPI } from '@/api/uitest'
import type { UiBrowserRemoteItem } from '@/api/uitest/browserRemote'
import type { UiAutoAgent } from '@/api/uitest/types'
import { ToolbarButton } from '@/components/core/toolbar'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Switch from '@ntestercui/Switch'
import { IconPlayerPlay, IconPlayerStop, IconRefresh } from '@tabler/icons-react'
import toast from '@/utils/core/toast'
import { unwrapPageItems } from '../utils'
import type { BrowserTabInfo, RecorderConnectionMode } from './RecorderBrowserPanel'
import { isValidRecorderStartUrl, normalizeRecorderStartUrl } from './recorderUrl'
import { extractErrorMessage } from '@/lib/error-message'

type EmbedMode = RecorderConnectionMode

const HEADLESS_GUIDE =
  '当前 Linux 环境无图形界面（缺少 XServer / DISPLAY），无法以有头模式启动浏览器。请先开启「无头模式」开关后再开始录制；或改用 Agent / 远程 CDP。'

function friendlyEmbedStartError(raw: string, headlessEnabled: boolean): string {
  const text = raw.trim()
  if (!text) return '启动失败'
  if (headlessEnabled) return text
  const lower = text.toLowerCase()
  if (
    /missing x|xserver|\$display|no display|xvfb|ozone_platform_x11|headless:\s*true/i.test(lower) ||
    (lower.includes('display') && lower.includes('launch'))
  ) {
    return HEADLESS_GUIDE
  }
  if (text.includes('启动浏览器失败') && /x server|display|xvfb/i.test(text)) {
    return HEADLESS_GUIDE
  }
  return text
}

export interface ServerEmbedPanelHandle {
  startRecording: () => Promise<void>
  stopRecording: () => Promise<void>
}

interface ServerEmbedPanelProps {
  sessionKey: string | null
  startUrl?: string
  onPolled?: () => void
  onAgentIdChange?: (agentId: number | null) => void
  onEmbedModeChange?: (mode: EmbedMode) => void
  onEmbedRunningChange?: (running: boolean) => void
  onPreviewImageChange?: (url: string) => void
  onBrowserStateChange?: (state: {
    url: string
    screenshot: string
    tabs: BrowserTabInfo[]
    activeTabIndex: number
  }) => void
  compact?: boolean
  hideActions?: boolean
  pollIntervalMs?: number
  onLog?: (message: string, level?: 'info' | 'success' | 'error') => void
}

export const ServerEmbedPanel = forwardRef<ServerEmbedPanelHandle, ServerEmbedPanelProps>(function ServerEmbedPanel({
  sessionKey,
  startUrl = '',
  onPolled,
  onAgentIdChange,
  onEmbedModeChange,
  onEmbedRunningChange,
  onPreviewImageChange,
  onBrowserStateChange,
  compact = false,
  hideActions = false,
  pollIntervalMs = 1500,
  onLog,
}, ref) {
  const [mode, setMode] = useState<EmbedMode>('server')
  const [agents, setAgents] = useState<UiAutoAgent[]>([])
  const [remotes, setRemotes] = useState<UiBrowserRemoteItem[]>([])
  const [agentId, setAgentId] = useState<string>('')
  const [remoteId, setRemoteId] = useState<string>('')
  const [cdpUrl, setCdpUrl] = useState('')
  const [headless, setHeadless] = useState(false)
  const [running, setRunning] = useState(false)
  const [loading, setLoading] = useState(false)
  const [screenshot, setScreenshot] = useState('')
  const [currentUrl, setCurrentUrl] = useState('')

  const onlineAgents = useMemo(
    () => agents.filter((a) => a.agent_status === 'online' || a.agent_status === 'busy'),
    [agents],
  )

  const loadOptions = useCallback(async () => {
    try {
      const [agentRes, remoteRes] = await Promise.all([
        UiAutoAgentAPI.listAgent({ page_no: 1, page_size: 100 }),
        UiAutoBrowserRemoteAPI.list({}),
      ])
      setAgents(unwrapPageItems<UiAutoAgent>(agentRes))
      const remoteData = (remoteRes as { data?: { items?: UiBrowserRemoteItem[] } })?.data ?? remoteRes
      setRemotes((remoteData as { items?: UiBrowserRemoteItem[] }).items ?? [])
    } catch {
      setAgents([])
      setRemotes([])
    }
  }, [])

  useEffect(() => {
    void loadOptions()
  }, [loadOptions])

  useEffect(() => {
    if (mode !== 'agent') {
      onAgentIdChange?.(null)
      return
    }
    onAgentIdChange?.(agentId ? Number(agentId) : null)
  }, [mode, agentId, onAgentIdChange])

  useEffect(() => {
    onEmbedModeChange?.(mode)
  }, [mode, onEmbedModeChange])

  useEffect(() => {
    onEmbedRunningChange?.(running)
  }, [running, onEmbedRunningChange])

  useEffect(() => {
    onPreviewImageChange?.(screenshot)
  }, [screenshot, onPreviewImageChange])

  const startRecording = useCallback(async () => {
    if (!sessionKey) {
      toast.warning('请先创建或选择录制会话')
      return
    }
    const normalizedUrl = normalizeRecorderStartUrl(startUrl)
    if (!isValidRecorderStartUrl(normalizedUrl)) {
      toast.warning('请先填写有效的起始网址（如 https://example.com）')
      return
    }
    setLoading(true)
    try {
      const payload: Record<string, unknown> = {
        url: normalizedUrl,
        headless,
      }
      if (mode === 'agent') {
        if (!agentId) {
          toast.warning('请选择在线执行节点')
          return
        }
        payload.agent_id = Number(agentId)
      } else if (mode === 'cdp') {
        if (remoteId) {
          payload.browser_remote_id = Number(remoteId)
        } else if (cdpUrl.trim()) {
          payload.cdp_url = cdpUrl.trim()
        } else {
          toast.warning('请选择远程浏览器或填写 CDP 地址')
          return
        }
      }
      await UiAutoRecorderAPI.startEmbedRecording(sessionKey, payload)
      setRunning(true)
      onLog?.(mode === 'agent' ? '已向 Agent 下发嵌入式录制任务' : '嵌入式录制已启动', 'success')
      toast.success(mode === 'agent' ? '已向 Agent 下发录制任务' : '嵌入式录制已启动')
    } catch (error) {
      const raw = extractErrorMessage(error, error instanceof Error ? error.message : '启动失败')
      const message = friendlyEmbedStartError(raw, headless || mode !== 'server')
      onLog?.(message, 'error')
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }, [sessionKey, startUrl, headless, mode, agentId, remoteId, cdpUrl, onLog])

  const pollRecording = useCallback(async (silent = false) => {
    if (!sessionKey || !running) return
    try {
      const res = await UiAutoRecorderAPI.pollEmbedRecording(sessionKey)
      const data = (res as { data?: Record<string, unknown> })?.data ?? res
      const added = Number((data as { added?: number }).added ?? 0)
      const url = String((data as { url?: string }).url || '')
      const shot = String((data as { screenshot?: string }).screenshot || '')
      const tabs = ((data as { tabs?: BrowserTabInfo[] }).tabs ?? []) as BrowserTabInfo[]
      const activeTabIndex = Number((data as { active_tab_index?: number }).active_tab_index ?? 0)
      if (url) setCurrentUrl(url)
      if (shot) setScreenshot(shot)
      if (url || shot || tabs.length) {
        onBrowserStateChange?.({
          url,
          screenshot: shot,
          tabs,
          activeTabIndex,
        })
      }
      if (added > 0) {
        onPolled?.()
        onLog?.(`同步 ${added} 个录制步骤`, 'info')
      }
      if (!silent && added > 0) toast.success(`同步 ${added} 个步骤`)
    } catch (error) {
      if (!silent) toast.error(error instanceof Error ? error.message : '轮询失败')
    }
  }, [sessionKey, running, onPolled, onBrowserStateChange])

  const stopRecording = useCallback(async () => {
    if (!sessionKey) return
    setLoading(true)
    try {
      await UiAutoRecorderAPI.stopEmbedRecording(sessionKey, {
        agent_id: mode === 'agent' && agentId ? Number(agentId) : null,
      })
      setRunning(false)
      setScreenshot('')
      onLog?.('嵌入式录制已停止', 'info')
      toast.success('录制已停止')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '停止失败')
    } finally {
      setLoading(false)
    }
  }, [sessionKey, mode, agentId, onLog])

  useEffect(() => {
    if (!running || mode === 'agent') return
    const interval = Math.min(30000, Math.max(500, pollIntervalMs))
    const timer = window.setInterval(() => void pollRecording(true), interval)
    return () => window.clearInterval(timer)
  }, [running, mode, pollRecording, pollIntervalMs])

  useImperativeHandle(ref, () => ({
    startRecording,
    stopRecording,
  }), [startRecording, stopRecording])

  return (
    <div className={`ui-recorder-embed${compact ? ' ui-recorder-embed--compact' : ''}`}>
      {!compact ? (
        <p className="ui-recorder-embed__intro">
          服务端注入录制：在浏览器页面注入采集脚本，轮询同步步骤与定位器候选。支持本地 Agent（CDP）、远程 CDP 或服务端直连浏览器。
        </p>
      ) : null}

      <div className="ui-recorder-embed__mode">
        {([
          ['server', '服务端直连', '服务器启动 Playwright（Windows 可见窗口，Linux 建议无头）'],
          ['cdp', '远程 CDP', '连接浏览器实例页配置的远程 CDP'],
          ['agent', 'Agent + CDP', '本地 Agent 连接 Chrome，步骤自动推送'],
        ] as const).map(([key, label, hint]) => (
          <button
            key={key}
            type="button"
            className={`ui-recorder-embed__mode-btn${mode === key ? ' is-active' : ''}`}
            onClick={() => setMode(key)}
          >
            <strong>{label}</strong>
            <span>{hint}</span>
          </button>
        ))}
      </div>

      {mode === 'agent' ? (
        <label className="ui-recorder-codegen__field">
          <span>执行节点</span>
          <Select
            value={agentId}
            onValueChange={setAgentId}
            items={onlineAgents.map((a) => ({
              id: String(a.id),
              label: `${a.name} (${a.agent_status})${a.cdp_url ? ` · ${a.cdp_url}` : ''}`,
              value: String(a.id),
            }))}
            placeholder="选择在线 Agent"
          />
        </label>
      ) : null}

      {mode === 'cdp' ? (
        <div className="ui-recorder-codegen__row">
          <label className="ui-recorder-codegen__field">
            <span>远程浏览器</span>
            <Select
              value={remoteId}
              onValueChange={setRemoteId}
              items={remotes.filter((r) => r.is_active).map((r) => ({
                id: String(r.id),
                label: `${r.name} · ${r.endpoint_url}`,
                value: String(r.id),
              }))}
              placeholder="可选"
            />
          </label>
          <label className="ui-recorder-codegen__field">
            <span>CDP 地址</span>
            <Input value={cdpUrl} onChange={(e) => setCdpUrl(e.target.value)} placeholder="http://127.0.0.1:9222" />
          </label>
        </div>
      ) : null}

      {mode === 'server' ? (
        <div className="ui-recorder-embed__switch-block">
          <label className="ui-recorder-embed__switch">
            <span>无头模式</span>
            <Switch checked={headless} onCheckedChange={setHeadless} />
          </label>
          {!headless ? (
            <p className="ui-auto-page__hint">Linux 无桌面环境请开启，否则开始录制会失败</p>
          ) : null}
        </div>
      ) : null}

      {!hideActions ? (
        <div className="ui-recorder-codegen__actions">
          <ToolbarButton action="enable" disabled={loading || running || !sessionKey} onClick={() => void startRecording()}>
            <IconPlayerPlay size={14} />
            开始注入录制
          </ToolbarButton>
          {mode !== 'agent' ? (
            <ToolbarButton action="refresh" disabled={!running} onClick={() => void pollRecording()}>
              <IconRefresh size={14} />
              手动轮询
            </ToolbarButton>
          ) : null}
          <ToolbarButton action="delete" disabled={loading || !running} onClick={() => void stopRecording()}>
            <IconPlayerStop size={14} />
            停止
          </ToolbarButton>
        </div>
      ) : null}

      {!compact && currentUrl ? <p className="ui-auto-page__hint">当前页面：{currentUrl}</p> : null}
      {!compact && screenshot ? (
        <div className="ui-recorder-embed__preview">
          <img src={screenshot} alt="录制预览" />
        </div>
      ) : null}
    </div>
  )
})
