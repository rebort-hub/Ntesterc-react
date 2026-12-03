import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconArrowsMaximize,
  IconRefresh,
  IconX,
} from '@tabler/icons-react'
import Input from '@ntestercui/Input'
import Tag from '@ntestercui/Tag'
import { UiAutoRecorderAPI } from '@/api/uitest'
import toast from '@/utils/core/toast'
import { AgentPreviewPanel, type PreviewInteractionMode, type PreviewPointerEvent } from '../components/AgentPreviewPanel'
import { FloatingBrowserPreview } from '../components/FloatingBrowserPreview'
import { useEmbedPreviewStream } from '../hooks/useEmbedPreviewStream'
import { usePreviewPointerMap } from '../hooks/usePreviewPointerMap'

export interface BrowserTabInfo {
  index: number
  title: string
  url: string
  active?: boolean
}

export type RecorderConnectionMode = 'agent' | 'cdp' | 'server'

interface RecorderBrowserPanelProps {
  sessionKey: string | null
  connectionMode: RecorderConnectionMode
  embedRunning: boolean
  agentId?: number | null
  fallbackImageUrl?: string | null
  browserUrl?: string
  tabs?: BrowserTabInfo[]
  activeTabIndex?: number
  title?: string
  subtitle?: string
  interactive?: boolean
  interactionMode?: PreviewInteractionMode
  viewportWidth?: number | null
  viewportHeight?: number | null
  onPointer?: (event: PreviewPointerEvent) => void
  onBrowserStateChange?: (state: {
    url: string
    screenshot: string
    tabs: BrowserTabInfo[]
    activeTabIndex: number
  }) => void
  className?: string
  floatable?: boolean
}

function unwrapResult<T>(res: unknown): T {
  const r = res as { data?: T }
  return (r?.data ?? res) as T
}

export function RecorderBrowserPanel({
  sessionKey,
  connectionMode,
  embedRunning,
  agentId = null,
  fallbackImageUrl,
  browserUrl = '',
  tabs = [],
  activeTabIndex = 0,
  title = '浏览器画面',
  subtitle,
  interactive = false,
  interactionMode = null,
  viewportWidth,
  viewportHeight,
  onPointer,
  onBrowserStateChange,
  className = '',
  floatable = true,
}: RecorderBrowserPanelProps) {
  const [addressInput, setAddressInput] = useState(browserUrl)
  const [busy, setBusy] = useState(false)
  const [floatOpen, setFloatOpen] = useState(false)

  useEffect(() => {
    if (browserUrl) setAddressInput(browserUrl)
  }, [browserUrl])

  const isAgentMode = connectionMode === 'agent'
  const stream = useEmbedPreviewStream(sessionKey, !isAgentMode && embedRunning)
  const displayUrl = stream.frameUrl || fallbackImageUrl || ''
  const chromeEnabled = !isAgentMode && embedRunning && Boolean(sessionKey)

  const { imgRef, mapClick, onImageLoad } = usePreviewPointerMap({
    viewportWidth,
    viewportHeight,
    onPointer,
  })

  const applyBrowserState = useCallback(
    (data: Record<string, unknown>) => {
      const url = String(data.url || '')
      const screenshot = String(data.screenshot || '')
      const nextTabs = (data.tabs as BrowserTabInfo[] | undefined) ?? []
      const nextIndex = Number(data.active_tab_index ?? 0)
      if (url) setAddressInput(url)
      onBrowserStateChange?.({
        url,
        screenshot,
        tabs: nextTabs,
        activeTabIndex: nextIndex,
      })
    },
    [onBrowserStateChange],
  )

  const runBrowserAction = useCallback(
    async (
      action: 'state' | 'back' | 'forward' | 'reload' | 'navigate' | 'switch_tab' | 'close_tab',
      extra?: { url?: string; index?: number },
    ) => {
      if (!sessionKey || !chromeEnabled) return
      setBusy(true)
      try {
        const res = await UiAutoRecorderAPI.embedBrowser(sessionKey, {
          action,
          url: extra?.url,
          index: extra?.index,
        })
        applyBrowserState(unwrapResult<Record<string, unknown>>(res))
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '浏览器操作失败')
      } finally {
        setBusy(false)
      }
    },
    [applyBrowserState, chromeEnabled, sessionKey],
  )

  const statusTag = useMemo(() => {
    if (isAgentMode) {
      if (!agentId) return { label: '未选择 Agent', tone: 'primary' as const }
      return { label: 'Agent 推流', tone: 'secondary' as const }
    }
    if (!embedRunning) return { label: '未连接', tone: 'primary' as const }
    if (stream.connected) return { label: '实时', tone: 'secondary' as const }
    if (displayUrl) return { label: '已连接', tone: 'warning' as const }
    return { label: '等待画面', tone: 'warning' as const }
  }, [agentId, displayUrl, embedRunning, isAgentMode, stream.connected])

  const placeholder = useMemo(() => {
    if (isAgentMode) {
      return agentId ? '等待 Agent 推送画面…' : '请选择 Agent 并开始录制'
    }
    if (!embedRunning) return '请先点击「开始录制」连接浏览器'
    return '等待浏览器画面…'
  }, [agentId, embedRunning, isAgentMode])

  const hint = subtitle || (isAgentMode
    ? 'Agent 模式：在本机 Chrome 中操作标签与地址栏'
    : 'CDP 实时画面 · 可切换标签、导航地址；点击画面录制')

  if (isAgentMode) {
    return (
      <AgentPreviewPanel
        source="agent"
        agentId={agentId}
        title={title}
        subtitle={hint}
        fallbackImageUrl={fallbackImageUrl}
        className={className}
        interactive={interactive}
        interactionMode={interactionMode}
        viewportWidth={viewportWidth}
        viewportHeight={viewportHeight}
        onPointer={onPointer}
        floatable={floatable}
        fill
      />
    )
  }

  return (
    <>
      <div className={`ui-recorder-browser ui-agent-preview ui-agent-preview--fill ${className}`.trim()}>
        <div className="ui-recorder-browser__chrome">
          <div className="ui-recorder-browser__nav">
            <button
              type="button"
              className="ui-recorder-browser__nav-btn"
              disabled={!chromeEnabled || busy}
              title="后退"
              onClick={() => void runBrowserAction('back')}
            >
              <IconArrowBackUp size={16} />
            </button>
            <button
              type="button"
              className="ui-recorder-browser__nav-btn"
              disabled={!chromeEnabled || busy}
              title="前进"
              onClick={() => void runBrowserAction('forward')}
            >
              <IconArrowForwardUp size={16} />
            </button>
            <button
              type="button"
              className="ui-recorder-browser__nav-btn"
              disabled={!chromeEnabled || busy}
              title="刷新"
              onClick={() => void runBrowserAction('reload')}
            >
              <IconRefresh size={16} />
            </button>
            <form
              className="ui-recorder-browser__address"
              onSubmit={(e) => {
                e.preventDefault()
                const target = addressInput.trim()
                if (!target) return
                void runBrowserAction('navigate', { url: target })
              }}
            >
              <Input
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
                placeholder="输入网址后回车"
                disabled={!chromeEnabled || busy}
              />
            </form>
          </div>
          {tabs.length ? (
            <div className="ui-recorder-browser__tabs">
              {tabs.map((tab) => (
                <div
                  key={`${tab.index}-${tab.url}`}
                  className={`ui-recorder-browser__tab-item${tab.index === activeTabIndex ? ' is-active' : ''}`}
                >
                  <button
                    type="button"
                    className="ui-recorder-browser__tab"
                    disabled={!chromeEnabled || busy}
                    title={tab.url}
                    onClick={() => void runBrowserAction('switch_tab', { index: tab.index })}
                  >
                    {tab.title || tab.url || `标签 ${tab.index + 1}`}
                  </button>
                  {tabs.length > 1 ? (
                    <button
                      type="button"
                      className="ui-recorder-browser__tab-close"
                      disabled={!chromeEnabled || busy}
                      title="关闭标签页"
                      onClick={(e) => {
                        e.stopPropagation()
                        void runBrowserAction('close_tab', { index: tab.index })
                      }}
                    >
                      <IconX size={12} />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="ui-agent-preview__head">
          <div>
            <h4>{title}</h4>
            <p className="ui-auto-page__hint ui-agent-preview__hint">{hint}</p>
          </div>
          <div className="ui-agent-preview__head-actions">
            {floatable && displayUrl ? (
              <button
                type="button"
                className="ui-agent-preview__float-btn"
                onClick={() => setFloatOpen(true)}
                title="放大为可拖动浮窗"
              >
                <IconArrowsMaximize size={14} />
                放大
              </button>
            ) : null}
            <Tag size="sm" bordered colors={statusTag.tone}>{statusTag.label}</Tag>
          </div>
        </div>

        <div
          className={`ui-agent-preview__stage ui-recorder-browser__stage${interactive && interactionMode && !floatOpen ? ' is-interactive' : ''}${floatOpen ? ' is-dimmed' : ''}`}
          onClick={(e) => {
            if (!interactive || !interactionMode || floatOpen) return
            mapClick(e.clientX, e.clientY)
          }}
        >
          {displayUrl ? (
            floatOpen ? (
              <div className="ui-agent-preview__float-placeholder">
                已在浮窗中显示，可拖动到任意位置操作
                <button type="button" onClick={() => setFloatOpen(false)}>收回内嵌</button>
              </div>
            ) : (
              <img
                ref={imgRef}
                src={displayUrl}
                alt="浏览器实时画面"
                className="ui-agent-preview__img"
                draggable={false}
                onLoad={(e) => onImageLoad(e.currentTarget)}
              />
            )
          ) : (
            <div className="ui-agent-preview__placeholder">{placeholder}</div>
          )}
        </div>
      </div>

      <FloatingBrowserPreview
        open={floatOpen}
        onClose={() => setFloatOpen(false)}
        displayUrl={displayUrl}
        title={title}
        hint={hint}
        interactive={interactive}
        interactionMode={interactionMode}
        viewportWidth={viewportWidth}
        viewportHeight={viewportHeight}
        onPointer={onPointer}
      />
    </>
  )
}
