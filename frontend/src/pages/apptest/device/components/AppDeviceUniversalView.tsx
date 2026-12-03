import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import type { AppAutoDevice, AppDeviceControlAction } from '@/api/apptest/types'
import Input from '@ntestercui/Input'
import { Button } from '@ntestercui/Button'
import { mapPointerToNative } from '../utils/streamPointerMap'
import { useAppDeviceScreen, type AppDevicePhoneSizeMode } from '../hooks/useAppDeviceScreen'
import DeviceCloudScreenPane from './DeviceCloudScreenPane'
import DeviceCloudQuickBar, { type QuickBarAction } from './DeviceCloudQuickBar'
import AppDeviceRecorderDock from './AppDeviceRecorderDock'
import FloatingDevicePreview from './FloatingDevicePreview'

export type AppDeviceUniversalVariant = 'studio' | 'panel' | 'recorder'

export interface CapturedControlEvent {
  control: AppDeviceControlAction
  captureAction: string
  x?: number
  y?: number
  x2?: number
  y2?: number
  text?: string
  duration?: number
}

export interface AppDeviceUniversalViewProps {
  device: AppAutoDevice | null
  enabled: boolean
  variant?: AppDeviceUniversalVariant
  allowInteraction?: boolean
  showMagnify?: boolean
  showQuickBar?: boolean
  showFooter?: boolean
  recording?: boolean
  pickMode?: boolean
  statusMode?: 'record' | 'debug'
  showRecordingBanner?: boolean
  forceOffline?: boolean
  forceOfflineTitle?: string
  forceOfflineDetail?: string
  floatTitle?: string
  floatHint?: string
  onControl?: (event: CapturedControlEvent) => void | Promise<void>
  onPickCoordinate?: (x: number, y: number) => void | Promise<void>
}

function controlToCapture(action: AppDeviceControlAction): CapturedControlEvent | null {
  switch (action.action) {
    case 'tap':
      return { control: action, captureAction: 'tap', x: action.x, y: action.y }
    case 'swipe':
      return {
        control: action,
        captureAction: 'swipe',
        x: action.x,
        y: action.y,
        x2: action.x2,
        y2: action.y2,
        duration: action.duration,
      }
    case 'text':
      return { control: action, captureAction: 'input', text: action.text }
    case 'back':
      return { control: action, captureAction: 'back' }
    case 'home':
      return { control: action, captureAction: 'home' }
    case 'recent':
      return { control: action, captureAction: 'recent_task' }
    default:
      return null
  }
}

export function AppDeviceUniversalView({
  device,
  enabled,
  variant = 'panel',
  allowInteraction = true,
  showMagnify = true,
  showQuickBar = false,
  showFooter = false,
  recording = false,
  pickMode = false,
  statusMode = 'record',
  showRecordingBanner = true,
  forceOffline = false,
  forceOfflineTitle,
  forceOfflineDetail,
  floatTitle,
  floatHint,
  onControl,
  onPickCoordinate,
}: AppDeviceUniversalViewProps) {
  const phoneSizeMode: AppDevicePhoneSizeMode =
    variant === 'studio'
      ? 'natural-scroll'
      : variant === 'recorder'
        ? 'recorder'
        : 'natural'
  const screen = useAppDeviceScreen({
    device,
    enabled,
    allowInteraction,
    phoneSizeMode,
    forceOffline,
    forceOfflineTitle,
    forceOfflineDetail,
  })

  const draggingRef = useRef(false)
  const dragStartRef = useRef({ x: 0, y: 0 })
  const [inputText, setInputText] = useState('')
  const [floatOpen, setFloatOpen] = useState(false)

  const statusText = useMemo(() => {
    if (!screen.deviceId && !forceOffline) return '请选择设备'
    if (screen.deviceUnavailable) return screen.offlineTitle
    if (screen.cloud.error) return screen.cloud.error
    if (device?.connection_status === 'busy') return '设备占用中，请先在设备管理页释放会话'
    if (!screen.cloud.ready) return '占用会话…'
    if (!screen.stream.connected) return '连接推流…'
    if (!screen.stream.agentOnline) return '推流节点离线'
    if (!screen.hasFrame) return '等待画面…'
    if (statusMode === 'debug') return '调试画面 — 执行步骤后查看设备状态'
    if (pickMode) return '拾取模式 — 点击屏幕解析控件并生成步骤'
    if (recording) {
      return showRecordingBanner ? '录制中 — 点击/滑动将写入步骤' : '预览就绪'
    }
    return '预览就绪（开始录制后采集操作）'
  }, [
    device?.connection_status,
    forceOffline,
    pickMode,
    recording,
    screen.cloud.error,
    screen.cloud.ready,
    screen.deviceId,
    screen.deviceUnavailable,
    screen.hasFrame,
    screen.offlineTitle,
    screen.stream.agentOnline,
    screen.stream.connected,
    showRecordingBanner,
    statusMode,
  ])

  const sendControlWithCapture = useCallback(
    async (action: AppDeviceControlAction) => {
      const ok = await screen.sendControl(action)
      if (ok && recording && onControl) {
        const evt = controlToCapture(action)
        if (evt) await onControl(evt)
      }
      return ok
    },
    [onControl, recording, screen],
  )

  const mapCoord = useCallback(
    (clientX: number, clientY: number) => {
      const display = screen.displayRef.current
      if (!display) return null
      const rect = display.getBoundingClientRect()
      return mapPointerToNative(clientX, clientY, rect, screen.streamSize.w, screen.streamSize.h)
    },
    [screen.displayRef, screen.streamSize.h, screen.streamSize.w],
  )

  const finishGesture = useCallback(
    async (clientX: number, clientY: number) => {
      if (!screen.interactive || !draggingRef.current) return
      draggingRef.current = false
      const end = mapCoord(clientX, clientY)
      if (!end) return
      const start = dragStartRef.current
      const dx = Math.abs(end.x - start.x)
      const dy = Math.abs(end.y - start.y)
      if (dx < 8 && dy < 8) {
        if (pickMode && onPickCoordinate) {
          await onPickCoordinate(end.x, end.y)
          return
        }
        await sendControlWithCapture({ action: 'tap', x: end.x, y: end.y })
      } else if (!pickMode) {
        await sendControlWithCapture({
          action: 'swipe',
          x: start.x,
          y: start.y,
          x2: end.x,
          y2: end.y,
          duration: 280,
        })
      }
    },
    [mapCoord, onPickCoordinate, pickMode, screen.interactive, sendControlWithCapture],
  )

  const onPointerDown = (e: ReactMouseEvent) => {
    if (!screen.interactive || floatOpen) return
    const pt = mapCoord(e.clientX, e.clientY)
    if (!pt) return
    dragStartRef.current = pt
    draggingRef.current = true
  }

  const onQuickAction = async (action: QuickBarAction) => {
    if (action === 'magnify') {
      if (screen.hasFrame) setFloatOpen(true)
      return
    }
    if (!screen.interactive) return
    if (action === 'rotateToggle') {
      await screen.rotateScreen()
      return
    }
    if (action === 'screenshot' || action === 'lock' || action === 'textInput' || action === 'gallery' || action === 'microphone' || action === 'volumeDown') return
    const map: Partial<Record<QuickBarAction, AppDeviceControlAction>> = {
      back: { action: 'back' },
      home: { action: 'home' },
      recent: { action: 'recent' },
    }
    const ctrl = map[action]
    if (ctrl) await sendControlWithCapture(ctrl)
  }

  const sendText = async () => {
    const text = inputText.trim()
    if (!text) return
    const ok = await sendControlWithCapture({ action: 'text', text })
    if (ok) setInputText('')
  }

  const magnifyEnabled = showMagnify && variant === 'studio'

  const phonePane = (
    <div className="app-device-universal__phone-wrap" style={screen.phoneFrameStyle}>
      <DeviceCloudScreenPane
        phoneW={screen.shellSize.w}
        phoneH={screen.shellSize.h}
        interactive={screen.interactive && !floatOpen}
        hasFrame={screen.hasFrame}
        loadingPhase={screen.loadingPhase}
        cloudError={screen.cloud.error}
        offlineTitle={screen.offlineTitle}
        offlineDetail={screen.offlineDetail}
        streamMode={screen.stream.streamMode}
        h264Decoder={screen.stream.h264Decoder}
        frameUrl={screen.stream.frameUrl}
        connected={screen.stream.connected}
        displayRef={screen.displayRef}
        videoRef={screen.videoRef}
        canvasRef={screen.canvasRef}
        onPointerDown={onPointerDown}
        onPointerUp={(e) => void finishGesture(e.clientX, e.clientY)}
        onPointerLeave={() => {
          draggingRef.current = false
        }}
        onMagnify={magnifyEnabled ? () => setFloatOpen(true) : undefined}
        magnifyDisabled={!screen.hasFrame || floatOpen}
      />
    </div>
  )

  const rootClass = `app-device-universal app-device-universal--${variant}`

  return (
    <div className={rootClass}>
      {variant === 'studio' ? (
        <div className="app-device-universal__canvas">
          <div className="app-device-universal__canvas-scroll">{phonePane}</div>
        </div>
      ) : variant === 'recorder' ? (
        <div className="app-device-universal__recorder-shell">
          <div className="app-device-universal__recorder-stage">
            <div className="app-device-universal__recorder-screen">
              <div className={`app-device-universal__stream-source${floatOpen ? ' is-hidden' : ''}`}>
                {phonePane}
              </div>
              {floatOpen ? (
                <div className="app-device-universal__float-placeholder" style={screen.phoneFrameStyle}>
                  <p>画面已在浮窗中显示，可拖动标题栏移动、缩放查看</p>
                  <Button size="sm" variant="bordered" colors="primary" onClick={() => setFloatOpen(false)}>
                    还原到面板
                  </Button>
                </div>
              ) : null}
            </div>
            {showQuickBar ? (
              <DeviceCloudQuickBar
                placement="right"
                layout="recorder"
                disabled={!device || screen.deviceUnavailable}
                onAction={(a) => void onQuickAction(a)}
              />
            ) : null}
          </div>
          <AppDeviceRecorderDock
            disabled={!screen.interactive}
            onRecent={() => void sendControlWithCapture({ action: 'recent' })}
            onHome={() => void sendControlWithCapture({ action: 'home' })}
            onBack={() => void sendControlWithCapture({ action: 'back' })}
          />
        </div>
      ) : (
        <div className="app-device-universal__panel-body">
          {showQuickBar ? (
            <DeviceCloudQuickBar
              disabled={!screen.cloud.ready}
              onAction={(a) => void onQuickAction(a)}
            />
          ) : null}
          <div className="app-device-universal__panel-screen">
            <div className={`app-device-universal__stream-source${floatOpen ? ' is-hidden' : ''}`}>
              {phonePane}
            </div>
            {floatOpen ? (
              <div className="app-device-universal__float-placeholder" style={screen.phoneFrameStyle}>
                <p>画面已在浮窗中显示，可拖动标题栏移动、缩放查看</p>
                <Button size="sm" variant="bordered" colors="primary" onClick={() => setFloatOpen(false)}>
                  还原到面板
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {showFooter ? (
        <div className="app-device-universal__footer">
          <div className="app-device-universal__input-row">
            <Input
              size="sm"
              value={inputText}
              disabled={!screen.interactive}
              placeholder="输入文本发送到设备"
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void sendText()
              }}
            />
            <Button size="sm" colors="primary" disabled={!screen.interactive} onClick={() => void sendText()}>
              发送
            </Button>
          </div>
          <div className="app-device-universal__status-row">
            <span className={`device-remote-control__status-dot is-${screen.statusDot}`} />
            <span className={`app-device-universal__status${recording && screen.hasFrame ? ' is-recording' : ''}`}>
              {statusText}
            </span>
            {screen.stream.error ? (
              <span className="device-remote-control__error">{screen.stream.error}</span>
            ) : null}
            {screen.streamSize.w > 0 && screen.streamSize.h > 0 ? (
              <span className="device-remote-control__resolution">
                {screen.streamSize.w}×{screen.streamSize.h}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      <FloatingDevicePreview
        open={floatOpen}
        onClose={() => setFloatOpen(false)}
        title={floatTitle || (device ? `${device.name} · 设备画面` : '设备画面')}
        hint={floatHint || '放大后可更清晰操作；点击/滑动同步控制设备'}
        phoneW={screen.shellSize.w}
        phoneH={screen.shellSize.h}
        interactive={screen.interactive}
        streamMode={screen.stream.streamMode}
        h264Decoder={screen.stream.h264Decoder}
        frameUrl={screen.stream.frameUrl}
        sourceVideoRef={screen.videoRef}
        sourceCanvasRef={screen.canvasRef}
        onSendControl={sendControlWithCapture}
      />
    </div>
  )
}

export default AppDeviceUniversalView
