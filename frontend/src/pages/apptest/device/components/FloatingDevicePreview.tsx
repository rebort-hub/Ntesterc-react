import {
  useCallback,
  useEffect,
  useRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'
import { IconMinus, IconPlus, IconX } from '@tabler/icons-react'
import type { AppDeviceControlAction } from '@/api/apptest/types'
import { useFloatingPreviewWindow } from '../hooks/useFloatingPreviewWindow'
import { mapPointerToNative } from '../utils/streamPointerMap'

interface FloatingDevicePreviewProps {
  open: boolean
  onClose: () => void
  title?: string
  hint?: string
  phoneW: number
  phoneH: number
  interactive: boolean
  streamMode: string
  h264Decoder: string
  frameUrl: string
  sourceVideoRef: RefObject<HTMLVideoElement | null>
  sourceCanvasRef: RefObject<HTMLCanvasElement | null>
  onSendControl: (action: AppDeviceControlAction) => Promise<boolean>
}

export default function FloatingDevicePreview({
  open,
  onClose,
  title = '设备画面',
  hint = '点击/滑动可远程操作设备',
  phoneW,
  phoneH,
  interactive,
  streamMode,
  h264Decoder,
  frameUrl,
  sourceVideoRef,
  sourceCanvasRef,
  onSendControl,
}: FloatingDevicePreviewProps) {
  const displayRef = useRef<HTMLDivElement | null>(null)
  const mirrorCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const draggingRef = useRef(false)
  const dragStartRef = useRef({ x: 0, y: 0 })
  const pointerIdRef = useRef<number | null>(null)

  const safeW = phoneW > 0 ? phoneW : 1080
  const safeH = phoneH > 0 ? phoneH : 1920
  const isLandscape = safeW > safeH

  const float = useFloatingPreviewWindow({
    open,
    defaultSize: isLandscape ? { w: 980, h: 700 } : { w: 460, h: 860 },
    defaultZoomIndex: 2,
  })

  const isH264 = streamMode === 'h264'
  const isJpeg = !isH264 && Boolean(frameUrl)

  useEffect(() => {
    if (!open || isJpeg) return
    let raf = 0
    const tick = () => {
      const mirror = mirrorCanvasRef.current
      const ctx = mirror?.getContext('2d', { alpha: false })
      if (mirror && ctx) {
        const video = sourceVideoRef.current
        const sourceCanvas = sourceCanvasRef.current
        if (isH264 && h264Decoder === 'mse' && video && video.videoWidth > 0) {
          if (mirror.width !== video.videoWidth || mirror.height !== video.videoHeight) {
            mirror.width = video.videoWidth
            mirror.height = video.videoHeight
          }
          ctx.drawImage(video, 0, 0, mirror.width, mirror.height)
        } else if (isH264 && h264Decoder === 'webcodecs' && sourceCanvas && sourceCanvas.width > 0) {
          if (mirror.width !== sourceCanvas.width || mirror.height !== sourceCanvas.height) {
            mirror.width = sourceCanvas.width
            mirror.height = sourceCanvas.height
          }
          ctx.drawImage(sourceCanvas, 0, 0, mirror.width, mirror.height)
        }
      }
      raf = window.requestAnimationFrame(tick)
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [open, isH264, isJpeg, h264Decoder, sourceCanvasRef, sourceVideoRef])

  const mapCoord = useCallback(
    (clientX: number, clientY: number) => {
      const display = displayRef.current
      if (!display) return null
      const rect = display.getBoundingClientRect()
      return mapPointerToNative(clientX, clientY, rect, safeW, safeH)
    },
    [safeH, safeW],
  )

  const finishGesture = useCallback(
    async (clientX: number, clientY: number) => {
      if (!interactive || !draggingRef.current) return
      draggingRef.current = false
      const end = mapCoord(clientX, clientY)
      if (!end) return
      const start = dragStartRef.current
      const dx = Math.abs(end.x - start.x)
      const dy = Math.abs(end.y - start.y)
      if (dx < 8 && dy < 8) {
        await onSendControl({ action: 'tap', x: end.x, y: end.y })
      } else {
        await onSendControl({
          action: 'swipe',
          x: start.x,
          y: start.y,
          x2: end.x,
          y2: end.y,
          duration: 280,
        })
      }
    },
    [interactive, mapCoord, onSendControl],
  )

  useEffect(() => {
    if (!open) return
    const onWindowPointerUp = (e: PointerEvent) => {
      if (!draggingRef.current) return
      if (pointerIdRef.current != null && e.pointerId !== pointerIdRef.current) return
      void finishGesture(e.clientX, e.clientY)
      pointerIdRef.current = null
    }
    window.addEventListener('pointerup', onWindowPointerUp)
    window.addEventListener('pointercancel', onWindowPointerUp)
    return () => {
      window.removeEventListener('pointerup', onWindowPointerUp)
      window.removeEventListener('pointercancel', onWindowPointerUp)
    }
  }, [open, finishGesture])

  const onDisplayPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive) return
    e.preventDefault()
    e.stopPropagation()
    const pt = mapCoord(e.clientX, e.clientY)
    if (!pt) return
    dragStartRef.current = pt
    draggingRef.current = true
    pointerIdRef.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onDisplayPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    void finishGesture(e.clientX, e.clientY)
    pointerIdRef.current = null
  }

  if (!open) return null

  const displayStyle: CSSProperties = float.fitMode
    ? {
        aspectRatio: `${safeW} / ${safeH}`,
        height: '100%',
        width: 'auto',
        maxWidth: '100%',
        maxHeight: '100%',
      }
    : {
        aspectRatio: `${safeW} / ${safeH}`,
        height: `${Math.round((isLandscape ? 360 : 520) * float.zoom)}px`,
        width: 'auto',
        maxWidth: '100%',
      }

  return createPortal(
    <div
      className="device-float-preview"
      style={{
        left: float.pos.x,
        top: float.pos.y,
        width: float.size.w,
        height: float.minimized ? 'auto' : float.size.h,
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="device-float-preview__title"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return
          e.preventDefault()
          float.startDrag(e.clientX, e.clientY)
        }}
      >
        <span className="device-float-preview__title-text">
          {title}
          <em>（拖标题栏移动 · 右下角缩放）</em>
        </span>
        <div className="device-float-preview__tools">
          <button type="button" title="收起" onClick={() => float.setMinimized((v) => !v)}>
            <IconMinus size={14} />
          </button>
          <button type="button" title="适应窗口" onClick={float.zoomFit}>适应</button>
          <button type="button" title="放大" onClick={float.zoomIn}>
            <IconPlus size={14} />
          </button>
          <button type="button" title="缩小" onClick={float.zoomOut}>
            <IconMinus size={14} />
          </button>
          <button type="button" title="关闭浮窗" onClick={onClose}>
            <IconX size={14} />
          </button>
        </div>
      </div>
      {!float.minimized ? (
        <div className="device-float-preview__body">
          {hint ? <p className="device-float-preview__hint">{hint}</p> : null}
          <div className={`device-float-preview__stage${interactive ? ' is-interactive' : ''}`}>
            <div className={`device-float-preview__phone-wrap${float.fitMode ? ' is-fit' : ''}`}>
              <div
                ref={displayRef}
                className={`device-float-preview__display${interactive ? ' is-interactive' : ''}`}
                style={displayStyle}
                onPointerDown={onDisplayPointerDown}
                onPointerUp={(e) => void onDisplayPointerUp(e)}
                onPointerCancel={(e) => void onDisplayPointerUp(e)}
              >
                {isJpeg ? (
                  <img
                    src={frameUrl}
                    alt="设备画面"
                    className="device-float-preview__media"
                    draggable={false}
                  />
                ) : (
                  <canvas ref={mirrorCanvasRef} className="device-float-preview__media" />
                )}
                {!interactive ? (
                  <div className="device-float-preview__waiting">等待画面…</div>
                ) : null}
              </div>
            </div>
          </div>
          <div
            className="device-float-preview__resize"
            onPointerDown={(e) => {
              e.stopPropagation()
              e.preventDefault()
              float.startResize(e.clientX, e.clientY)
            }}
          />
        </div>
      ) : null}
    </div>,
    document.body,
  )
}
