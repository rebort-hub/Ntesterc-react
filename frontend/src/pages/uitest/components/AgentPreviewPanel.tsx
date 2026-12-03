import { useMemo, useState } from 'react'
import Tag from '@ntestercui/Tag'
import { IconArrowsMaximize } from '@tabler/icons-react'
import { useAgentPreviewStream } from '../hooks/useAgentPreviewStream'
import { usePreviewPointerMap } from '../hooks/usePreviewPointerMap'
import { FloatingBrowserPreview } from './FloatingBrowserPreview'

export type PreviewInteractionMode = 'record' | 'pick' | null

export interface PreviewPointerEvent {
  x: number
  y: number
  viewportWidth: number
  viewportHeight: number
}

export type AgentPreviewSource = 'agent' | 'embed'

interface AgentPreviewPanelProps {
  agentId: number | null | undefined
  source?: AgentPreviewSource
  title?: string
  fallbackImageUrl?: string | null
  className?: string
  interactive?: boolean
  interactionMode?: PreviewInteractionMode
  viewportWidth?: number | null
  viewportHeight?: number | null
  onPointer?: (event: PreviewPointerEvent) => void
  floatable?: boolean
  /** 录制工作台：画面铺满右侧区域 */
  fill?: boolean
  /** fill 模式下标题下的固定说明 */
  subtitle?: string
}

export function AgentPreviewPanel({
  agentId,
  source = 'agent',
  title = '浏览器画面',
  fallbackImageUrl,
  className = '',
  interactive = false,
  interactionMode = null,
  viewportWidth,
  viewportHeight,
  onPointer,
  floatable = false,
  fill = false,
  subtitle,
}: AgentPreviewPanelProps) {
  const { frameUrl, connected, agentOnline, error } = useAgentPreviewStream(agentId)
  const displayUrl = frameUrl || fallbackImageUrl || ''
  const [floatOpen, setFloatOpen] = useState(false)

  const { imgRef, mapClick, onImageLoad } = usePreviewPointerMap({
    viewportWidth,
    viewportHeight,
    onPointer,
  })

  const statusTag = useMemo(() => {
    if (source === 'embed') {
      if (displayUrl) return { label: '已连接', tone: 'secondary' as const }
      return { label: '未连接', tone: 'primary' as const }
    }
    if (!agentId) return { label: '未选择 Agent', tone: 'primary' as const }
    if (connected && frameUrl) return { label: '实时', tone: 'secondary' as const }
    if (connected) return { label: '已连接', tone: 'warning' as const }
    if (agentOnline) return { label: '等待推流', tone: 'warning' as const }
    return { label: '离线', tone: 'primary' as const }
  }, [agentId, connected, displayUrl, frameUrl, agentOnline, source])

  const hint = useMemo(() => {
    if (subtitle) return subtitle
    if (!interactive || !interactionMode) return ''
    if (interactionMode === 'pick') return '拾取模式：点击画面元素查看定位器（可点「放大」浮窗操作）'
    return '录制模式：点击画面 = CDP 回放并录制（可点「放大」浮窗操作）'
  }, [interactive, interactionMode, subtitle])

  return (
    <>
      <div className={`ui-agent-preview${fill ? ' ui-agent-preview--fill' : ''} ${className}`.trim()}>
        <div className="ui-agent-preview__head">
          <div>
            <h4>{title}</h4>
            {hint ? <p className="ui-auto-page__hint ui-agent-preview__hint">{hint}</p> : null}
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
          className={`ui-agent-preview__stage${interactive && interactionMode && !floatOpen ? ' is-interactive' : ''}${floatOpen ? ' is-dimmed' : ''}`}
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
            <div className="ui-agent-preview__placeholder">
              {error || (source === 'embed'
                ? '请先开始嵌入式录制'
                : agentId
                  ? '等待 Agent 推送画面…'
                  : '请选择 Agent 并开始录制')}
            </div>
          )}
        </div>
        {error && displayUrl ? (
          <p className="ui-auto-page__hint">HTTP 截图兜底 · {error}</p>
        ) : null}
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
