import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { IconMinus, IconPlus, IconX } from '@tabler/icons-react'
import type { PreviewInteractionMode, PreviewPointerEvent } from './AgentPreviewPanel'
import { usePreviewPointerMap } from '../hooks/usePreviewPointerMap'

const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3]
const MIN_W = 380
const MIN_H = 280

interface FloatingBrowserPreviewProps {
  open: boolean
  onClose: () => void
  displayUrl: string
  title?: string
  hint?: string
  interactive?: boolean
  interactionMode?: PreviewInteractionMode
  viewportWidth?: number | null
  viewportHeight?: number | null
  onPointer?: (event: PreviewPointerEvent) => void
}

export function FloatingBrowserPreview({
  open,
  onClose,
  displayUrl,
  title = '浏览器画面',
  hint = '',
  interactive = false,
  interactionMode = null,
  viewportWidth,
  viewportHeight,
  onPointer,
}: FloatingBrowserPreviewProps) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x: 80, y: 72 })
  const [size, setSize] = useState({ w: 760, h: 560 })
  const [minimized, setMinimized] = useState(false)
  const [zoomIndex, setZoomIndex] = useState(2)
  const [fitMode, setFitMode] = useState(true)
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null)
  const resizeRef = useRef<{ startX: number; startY: number; originW: number; originH: number } | null>(null)

  const { imgRef, mapClick, onImageLoad } = usePreviewPointerMap({
    viewportWidth,
    viewportHeight,
    onPointer,
  })

  useEffect(() => {
    if (!open) return
    const vw = window.innerWidth
    const vh = window.innerHeight
    setPos({
      x: Math.max(24, Math.round((vw - size.w) / 2)),
      y: Math.max(48, Math.round((vh - size.h) / 2)),
    })
  }, [open])

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (dragRef.current) {
        const d = dragRef.current
        setPos({
          x: Math.max(0, d.originX + (e.clientX - d.startX)),
          y: Math.max(0, d.originY + (e.clientY - d.startY)),
        })
      }
      if (resizeRef.current) {
        const r = resizeRef.current
        setSize({
          w: Math.max(MIN_W, r.originW + (e.clientX - r.startX)),
          h: Math.max(MIN_H, r.originH + (e.clientY - r.startY)),
        })
        setFitMode(false)
      }
    }
    const onUp = () => {
      dragRef.current = null
      resizeRef.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [])

  const zoomIn = useCallback(() => {
    setFitMode(false)
    setZoomIndex((i) => Math.min(ZOOM_LEVELS.length - 1, i + 1))
  }, [])

  const zoomOut = useCallback(() => {
    setFitMode(false)
    setZoomIndex((i) => Math.max(0, i - 1))
  }, [])

  const zoomFit = useCallback(() => {
    setFitMode(true)
    setZoomIndex(2)
  }, [])

  const zoom = ZOOM_LEVELS[zoomIndex]

  if (!open || !displayUrl) return null

  return createPortal(
    <div
      className="ui-float-preview"
      style={{
        left: pos.x,
        top: pos.y,
        width: size.w,
        height: minimized ? 'auto' : size.h,
      }}
    >
      <div
        className="ui-float-preview__title"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            originX: pos.x,
            originY: pos.y,
          }
        }}
      >
        <span className="ui-float-preview__title-text">
          {title}
          <em>（拖标题栏移动 · 右下角缩放）</em>
        </span>
        <div className="ui-float-preview__tools">
          <button type="button" title="收起" onClick={() => setMinimized((v) => !v)}>
            <IconMinus size={14} />
          </button>
          <button type="button" title="适应窗口" onClick={zoomFit}>适应</button>
          <button type="button" title="放大" onClick={zoomIn}>
            <IconPlus size={14} />
          </button>
          <button type="button" title="缩小" onClick={zoomOut}>
            <IconMinus size={14} />
          </button>
          <button type="button" title="关闭浮窗" onClick={onClose}>
            <IconX size={14} />
          </button>
        </div>
      </div>
      {!minimized ? (
        <div className="ui-float-preview__body" ref={bodyRef}>
          {hint ? <p className="ui-float-preview__hint">{hint}</p> : null}
          <div
            className={`ui-float-preview__stage${interactive && interactionMode ? ' is-interactive' : ''}`}
            onClick={(e) => {
              if (!interactive || !interactionMode) return
              mapClick(e.clientX, e.clientY)
            }}
          >
            <div
              className="ui-float-preview__zoom-wrap"
              style={
                fitMode
                  ? undefined
                  : { transform: `scale(${zoom})`, transformOrigin: 'top center' }
              }
            >
              <img
                ref={imgRef}
                src={displayUrl}
                alt="浏览器实时画面"
                className={`ui-float-preview__img${fitMode ? ' is-fit' : ''}`}
                draggable={false}
                onLoad={(e) => onImageLoad(e.currentTarget)}
              />
            </div>
          </div>
          <div
            className="ui-float-preview__resize"
            onPointerDown={(e) => {
              e.stopPropagation()
              resizeRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                originW: size.w,
                originH: size.h,
              }
            }}
          />
        </div>
      ) : null}
    </div>,
    document.body,
  )
}
