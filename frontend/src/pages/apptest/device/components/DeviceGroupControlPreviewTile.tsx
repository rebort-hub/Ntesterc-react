import {
  useMemo,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
} from 'react'
import type { AppAutoDevice } from '@/api/apptest/types'
import Tag from '@ntestercui/Tag'
import { useAppDevicePreviewStream } from '../hooks/useAppDevicePreviewStream'
import { useDeviceStreamSize } from '../hooks/useDeviceStreamSize'
import { getDeviceResolution } from '../deviceCatalog'
import { mapPointerToNative } from '../utils/streamPointerMap'

export interface GroupPreviewGesture {
  action: 'tap' | 'swipe'
  x: number
  y: number
  x2?: number
  y2?: number
  duration?: number
  nativeW: number
  nativeH: number
}

interface DeviceGroupControlPreviewTileProps {
  device: AppAutoDevice
  interactive?: boolean
  onGesture?: (payload: GroupPreviewGesture) => void
}

export default function DeviceGroupControlPreviewTile({
  device,
  interactive = false,
  onGesture,
}: DeviceGroupControlPreviewTileProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const displayRef = useRef<HTMLDivElement | null>(null)
  const draggingRef = useRef(false)
  const dragStartRef = useRef({ x: 0, y: 0 })

  const stream = useAppDevicePreviewStream(device.id, videoRef, canvasRef)

  const hasFrame = useMemo(() => {
    if (stream.streamMode === 'h264') {
      if (stream.hasDecodedFrame) return true
      if (stream.h264Decoder === 'mse' && videoRef.current && videoRef.current.videoWidth > 0) return true
      return false
    }
    return Boolean(stream.frameUrl)
  }, [stream.frameUrl, stream.h264Decoder, stream.hasDecodedFrame, stream.streamMode])

  const streamSize = useDeviceStreamSize(
    device,
    stream.deviceMeta.resolution || getDeviceResolution(device),
    hasFrame,
    stream.streamMode,
    stream.h264Decoder,
    stream.frameUrl,
    videoRef as RefObject<HTMLVideoElement | null>,
    canvasRef as RefObject<HTMLCanvasElement | null>,
  )

  const [aspectW, aspectH] = useMemo(() => {
    const w = streamSize.w > 0 ? streamSize.w : 1080
    const h = streamSize.h > 0 ? streamSize.h : 1920
    return [w, h]
  }, [streamSize.h, streamSize.w])

  const statusLabel = hasFrame
    ? '实时'
    : stream.connected && stream.agentOnline
      ? '加载中'
      : stream.connected
        ? '连接中'
        : '未连接'

  const mapCoord = (event: ReactMouseEvent) => {
    const display = displayRef.current
    if (!display) return null
    const rect = display.getBoundingClientRect()
    return mapPointerToNative(event.clientX, event.clientY, rect, streamSize.w, streamSize.h)
  }

  const onPointerDown = (event: ReactMouseEvent) => {
    if (!interactive || !hasFrame) return
    const point = mapCoord(event)
    if (!point) return
    draggingRef.current = true
    dragStartRef.current = point
  }

  const onPointerUp = (event: ReactMouseEvent) => {
    if (!interactive || !hasFrame || !draggingRef.current) return
    draggingRef.current = false
    const end = mapCoord(event)
    if (!end) return
    const start = dragStartRef.current
    const dx = Math.abs(end.x - start.x)
    const dy = Math.abs(end.y - start.y)
    if (dx < 8 && dy < 8) {
      onGesture?.({
        action: 'tap',
        x: end.x,
        y: end.y,
        nativeW: streamSize.w,
        nativeH: streamSize.h,
      })
      return
    }
    onGesture?.({
      action: 'swipe',
      x: start.x,
      y: start.y,
      x2: end.x,
      y2: end.y,
      duration: 280,
      nativeW: streamSize.w,
      nativeH: streamSize.h,
    })
  }

  const placeholder =
    device.connection_status === 'offline'
      ? '设备离线'
      : !stream.connected
        ? '连接中…'
        : stream.agentOnline
          ? '加载画面…'
          : '等待节点…'

  return (
    <div className="group-control-tile">
      <div className="group-control-tile__header">
        <span className="group-control-tile__name" title={device.name}>{device.name}</span>
        <Tag size="sm" bordered colors={hasFrame ? 'secondary' : 'neutral'}>{statusLabel}</Tag>
      </div>
      <div
        className="group-control-tile__phone"
        style={{ aspectRatio: `${aspectW} / ${aspectH}` }}
      >
        <div
          ref={displayRef}
          className={`group-control-tile__display${interactive && hasFrame ? ' is-interactive' : ''}`}
          onMouseDown={onPointerDown}
          onMouseUp={onPointerUp}
          onMouseLeave={() => {
            draggingRef.current = false
          }}
        >
          <video
            ref={videoRef}
            className={`group-control-tile__media${stream.streamMode !== 'h264' || stream.h264Decoder !== 'mse' ? ' is-hidden' : ''}`}
            muted
            autoPlay
            playsInline
          />
          <canvas
            ref={canvasRef}
            className={`group-control-tile__media${stream.streamMode !== 'h264' || stream.h264Decoder !== 'webcodecs' ? ' is-hidden' : ''}`}
          />
          {stream.streamMode !== 'h264' && stream.frameUrl ? (
            <img src={stream.frameUrl} alt="" className="group-control-tile__media" draggable={false} />
          ) : null}
          {!hasFrame ? <div className="group-control-tile__placeholder">{placeholder}</div> : null}
        </div>
      </div>
    </div>
  )
}
