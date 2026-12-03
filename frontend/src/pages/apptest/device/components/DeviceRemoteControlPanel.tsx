import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import type { AppAutoDevice } from '@/api/apptest/types'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import { Dialog } from '@ntestercui/Dialog'
import { useAppDevicePreviewStream } from '../hooks/useAppDevicePreviewStream'
import { useDeviceCloudSession } from '../hooks/useDeviceCloudSession'
import { useDeviceStreamSize } from '../hooks/useDeviceStreamSize'
import { mapPointerToNative } from '../utils/streamPointerMap'
import { isAppDeviceUnavailable } from '../deviceCatalog'
import DeviceCloudQuickBar, { type QuickBarAction } from './DeviceCloudQuickBar'
import DeviceCloudScreenPane from './DeviceCloudScreenPane'
import FloatingDevicePreview from './FloatingDevicePreview'
import DeviceCloudSidePanel, { type CloudScreenshotItem } from './DeviceCloudSidePanel'
import AppDeviceCloudAPI from '@/api/apptest/device-cloud'
import toast from '@/utils/core/toast'
import type { CloudToolbarAction } from './DeviceCloudToolbar'

interface DeviceRemoteControlPanelProps {
  device: AppAutoDevice | null
  open: boolean
  onClose: () => void
  projectId: number
  devices: AppAutoDevice[]
  favorites: Set<number>
  onSelectDevice: (device: AppAutoDevice) => void
}

type LoadingPhase = 'session' | 'connect' | 'stream' | 'decode' | 'offline' | 'ready'

export default function DeviceRemoteControlPanel({
  device,
  open,
  onClose,
  projectId,
  devices,
  favorites,
  onSelectDevice,
}: DeviceRemoteControlPanelProps) {
  const deviceId = open && device ? device.id : null
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const displayRef = useRef<HTMLDivElement | null>(null)
  const draggingRef = useRef(false)
  const dragStartRef = useRef({ x: 0, y: 0 })

  const [inputText, setInputText] = useState('')
  const [screenshots, setScreenshots] = useState<CloudScreenshotItem[]>([])
  const [rotateTick, setRotateTick] = useState(0)
  const [floatOpen, setFloatOpen] = useState(false)

  const deviceUnavailable = isAppDeviceUnavailable(device)
  const sessionActive = open && !deviceUnavailable
  const cloud = useDeviceCloudSession(deviceId, sessionActive)
  const stream = useAppDevicePreviewStream(deviceId, videoRef, canvasRef, sessionActive && cloud.ready)

  useEffect(() => {
    if (!open) {
      setInputText('')
      setScreenshots([])
      setRotateTick(0)
      setFloatOpen(false)
    }
  }, [open, device?.id])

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
    stream.deviceMeta.resolution,
    hasFrame,
    stream.streamMode,
    stream.h264Decoder,
    stream.frameUrl,
    videoRef,
    canvasRef,
    rotateTick,
  )

  const loadingPhase = useMemo((): LoadingPhase | null => {
    if (hasFrame) return null
    if (deviceUnavailable) return 'offline'
    if (cloud.error) return 'offline'
    if (!cloud.ready) return 'session'
    if (!stream.connected) return 'connect'
    if (!stream.agentOnline) return 'offline'
    if (stream.connected && stream.agentOnline) return stream.streamMode ? 'decode' : 'stream'
    return 'stream'
  }, [
    cloud.error,
    cloud.ready,
    deviceUnavailable,
    hasFrame,
    stream.agentOnline,
    stream.connected,
    stream.streamMode,
  ])

  const statusText = cloud.error
    ? '会话失败'
    : !cloud.ready
      ? '占用会话…'
      : !stream.connected
        ? '连接推流…'
        : !stream.agentOnline
          ? '节点离线'
          : hasFrame
            ? '云真机已就绪'
            : '等待画面…'

  const statusDot = hasFrame && cloud.ready ? 'on' : stream.connected ? 'warn' : 'off'

  const interactive = cloud.ready && hasFrame

  const mapCoord = useCallback(
    (event: ReactMouseEvent) => {
      const display = displayRef.current
      if (!display) return null
      const rect = display.getBoundingClientRect()
      return mapPointerToNative(event.clientX, event.clientY, rect, streamSize.w, streamSize.h)
    },
    [streamSize.w, streamSize.h],
  )

  const runToolbarAction = async (action: CloudToolbarAction) => {
    switch (action) {
      case 'back':
        await cloud.sendControl({ action: 'back' })
        break
      case 'home':
        await cloud.sendControl({ action: 'home' })
        break
      case 'recent':
        await cloud.sendControl({ action: 'recent' })
        break
      case 'rotatePortrait':
        setRotateTick((t) => t + 1)
        await cloud.sendControl({ action: 'rotate', orientation: 0 })
        break
      case 'rotateLandscape':
        setRotateTick((t) => t + 1)
        await cloud.sendControl({ action: 'rotate', orientation: 1 })
        break
      case 'volumeUp':
        await cloud.sendControl({ action: 'volume', direction: 'up' })
        break
      case 'volumeMute':
        await cloud.sendControl({ action: 'volume', direction: 'mute' })
        break
      case 'power':
        await cloud.sendControl({ action: 'power' })
        break
      default:
        break
    }
  }

  const captureScreenshot = async () => {
    if (!deviceId || !cloud.ready) return
    try {
      const res = await AppDeviceCloudAPI.screenshot(deviceId)
      if (!res?.image) throw new Error('截屏失败')
      const fmt = res.format || 'jpeg'
      setScreenshots((prev) => [
        { id: `${Date.now()}`, dataUrl: `data:image/${fmt};base64,${res.image}`, createdAt: Date.now() },
        ...prev,
      ])
      toast.success('截屏成功')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '截屏失败')
    }
  }

  const onQuickAction = async (action: QuickBarAction) => {
    if (action === 'rotateToggle') {
      const orientation = streamSize.w > streamSize.h ? 0 : 1
      setRotateTick((t) => t + 1)
      await cloud.sendControl({ action: 'rotate', orientation })
      return
    }
    if (action === 'screenshot') {
      await captureScreenshot()
      return
    }
    if (
      action === 'lock' ||
      action === 'magnify' ||
      action === 'textInput' ||
      action === 'gallery' ||
      action === 'microphone' ||
      action === 'volumeDown'
    ) {
      return
    }
    await runToolbarAction(action)
  }

  const onPointerDown = (e: ReactMouseEvent) => {
    if (!interactive) return
    const pt = mapCoord(e)
    if (!pt) return
    dragStartRef.current = pt
    draggingRef.current = true
  }

  const onPointerUp = async (e: ReactMouseEvent) => {
    if (!interactive || !draggingRef.current) return
    draggingRef.current = false
    const end = mapCoord(e)
    if (!end) return
    const start = dragStartRef.current
    const dx = Math.abs(end.x - start.x)
    const dy = Math.abs(end.y - start.y)
    if (dx < 8 && dy < 8) {
      await cloud.sendControl({ action: 'tap', x: end.x, y: end.y })
    } else {
      await cloud.sendControl({
        action: 'swipe',
        x: start.x,
        y: start.y,
        x2: end.x,
        y2: end.y,
        duration: 280,
      })
    }
  }

  const sendText = async () => {
    const text = inputText.trim()
    if (!text) return
    const ok = await cloud.sendControl({ action: 'text', text })
    if (ok) setInputText('')
  }

  return (
    <Dialog
      hideFooter
      size="lg"
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      title={device ? `云真机 — ${device.name}` : '云真机'}
      className="device-remote-dialog device-cloud-dialog device-cloud-dialog--v2"
    >
      <div className="device-remote-control device-cloud-shell device-cloud-v2">
        <div className="device-cloud-v2__body">
          <div className="device-cloud-v2__left">
            <DeviceCloudQuickBar disabled={!cloud.ready} onAction={(a) => void onQuickAction(a)} />
            <div className="device-cloud-v2__screen-host">
              <div className={`device-cloud-stream-source${floatOpen ? ' is-hidden' : ''}`}>
                <DeviceCloudScreenPane
                  phoneW={streamSize.w}
                  phoneH={streamSize.h}
                  interactive={interactive && !floatOpen}
                  hasFrame={hasFrame}
                  loadingPhase={loadingPhase}
                  cloudError={cloud.error}
                  streamMode={stream.streamMode}
                  h264Decoder={stream.h264Decoder}
                  frameUrl={stream.frameUrl}
                  connected={stream.connected}
                  displayRef={displayRef}
                  videoRef={videoRef}
                  canvasRef={canvasRef}
                  onPointerDown={onPointerDown}
                  onPointerUp={(e) => void onPointerUp(e)}
                  onPointerLeave={() => {
                    draggingRef.current = false
                  }}
                  onMagnify={() => setFloatOpen(true)}
                  magnifyDisabled={!hasFrame || floatOpen}
                />
              </div>
              {floatOpen ? (
                <div className="device-cloud-v2__float-placeholder">
                  <p>画面已在浮窗中显示，可拖动标题栏移动窗口</p>
                  <Button size="sm" variant="bordered" colors="primary" onClick={() => setFloatOpen(false)}>
                    还原到面板
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
          <DeviceCloudSidePanel
            device={device}
            projectId={projectId}
            sessionReady={cloud.ready}
            devices={devices}
            favorites={favorites}
            screenshots={screenshots}
            onScreenshotCapture={(item) => setScreenshots((prev) => [item, ...prev])}
            onSelectDevice={onSelectDevice}
          />
        </div>

        <div className="device-remote-control__footer">
          <div className="device-remote-control__input-row">
            <Input
              value={inputText}
              disabled={!interactive}
              placeholder="输入文本发送到设备"
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void sendText()
              }}
            />
            <Button size="sm" colors="primary" disabled={!interactive} onClick={() => void sendText()}>
              发送
            </Button>
          </div>
          <div className="device-remote-control__status">
            <span className={`device-remote-control__status-dot is-${statusDot}`} />
            <span>{statusText}</span>
            {stream.error ? <span className="device-remote-control__error">{stream.error}</span> : null}
            {streamSize.w > 0 && streamSize.h > 0 ? (
              <span className="device-remote-control__resolution">
                {streamSize.w}×{streamSize.h}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <FloatingDevicePreview
        open={floatOpen}
        onClose={() => setFloatOpen(false)}
        title={device ? `${device.name} · 设备画面` : '设备画面'}
        hint="放大后可更清晰操作；点击/滑动同步控制设备"
        phoneW={streamSize.w}
        phoneH={streamSize.h}
        interactive={interactive}
        streamMode={stream.streamMode}
        h264Decoder={stream.h264Decoder}
        frameUrl={stream.frameUrl}
        sourceVideoRef={videoRef}
        sourceCanvasRef={canvasRef}
        onSendControl={cloud.sendControl}
      />
    </Dialog>
  )
}
