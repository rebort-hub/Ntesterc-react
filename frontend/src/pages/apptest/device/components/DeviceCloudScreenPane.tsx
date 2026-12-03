import type { CSSProperties, MouseEvent as ReactMouseEvent, RefObject } from 'react'
import { IconArrowsMaximize } from '@tabler/icons-react'

type LoadingPhase = 'session' | 'connect' | 'stream' | 'decode' | 'offline' | 'ready'

function DeviceStreamLoading({
  phase,
  detail,
  title,
}: {
  phase: LoadingPhase
  detail?: string
  title?: string
}) {
  const resolvedTitle =
    title ??
    (phase === 'session'
      ? '正在建立云真机会话'
      : phase === 'connect'
        ? '正在连接推流通道'
        : phase === 'stream'
          ? '正在启动画面采集'
          : phase === 'decode'
            ? '正在解码首帧'
            : phase === 'offline'
              ? '设备节点离线'
              : '加载中')
  return (
    <div className="device-cloud-loading" role="status" aria-live="polite">
      {phase !== 'offline' ? <div className="device-cloud-loading__ring" aria-hidden /> : null}
      <p className="device-cloud-loading__title">{resolvedTitle}</p>
      {detail ? <p className="device-cloud-loading__detail">{detail}</p> : null}
    </div>
  )
}

export interface DeviceCloudScreenPaneProps {
  phoneW: number
  phoneH: number
  interactive: boolean
  hasFrame: boolean
  loadingPhase: LoadingPhase | null
  cloudError: string | null
  streamMode: string
  h264Decoder: string
  frameUrl: string
  connected: boolean
  displayRef: RefObject<HTMLDivElement | null>
  videoRef: RefObject<HTMLVideoElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  onPointerDown: (e: ReactMouseEvent) => void
  onPointerUp: (e: ReactMouseEvent) => void
  onPointerLeave: () => void
  variant?: 'embedded' | 'float'
  onMagnify?: () => void
  magnifyDisabled?: boolean
  offlineTitle?: string
  offlineDetail?: string
}

export default function DeviceCloudScreenPane({
  phoneW,
  phoneH,
  interactive,
  hasFrame,
  loadingPhase,
  cloudError,
  streamMode,
  h264Decoder,
  frameUrl,
  connected,
  displayRef,
  videoRef,
  canvasRef,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  variant = 'embedded',
  onMagnify,
  magnifyDisabled = false,
  offlineTitle,
  offlineDetail,
}: DeviceCloudScreenPaneProps) {
  const safeW = phoneW > 0 ? phoneW : 1080
  const safeH = phoneH > 0 ? phoneH : 1920
  const isFloat = variant === 'float'

  return (
    <div
      className={isFloat ? 'device-float-preview__screen-stage' : 'device-cloud-v2__screen-stage'}
      style={
        {
          '--phone-w': safeW,
          '--phone-h': safeH,
        } as CSSProperties
      }
    >
      {onMagnify && !isFloat ? (
        <button
          type="button"
          className="device-cloud-screen__magnify-btn"
          title="放大为可拖动浮窗"
          disabled={magnifyDisabled}
          onClick={onMagnify}
        >
          <IconArrowsMaximize size={14} />
          放大
        </button>
      ) : null}
      <div
        className={`device-remote-control__phone device-cloud-v2__phone${
          safeW > safeH ? ' is-landscape' : ' is-portrait'
        }${!hasFrame ? ' is-loading' : ''}${isFloat ? ' is-float' : ''}`}
      >
        <div className="device-remote-control__bezel">
          <div className="device-remote-control__speaker" />
          <div
            ref={displayRef}
            className={`device-remote-control__display${interactive ? ' is-interactive' : ''}`}
            onMouseDown={onPointerDown}
            onMouseMove={(e) => e.buttons === 1 && e.preventDefault()}
            onMouseUp={onPointerUp}
            onMouseLeave={onPointerLeave}
          >
            <video
              ref={videoRef}
              className={`device-remote-control__media${
                streamMode === 'h264' && h264Decoder === 'mse' ? '' : ' is-hidden'
              }`}
              muted
              autoPlay
              playsInline
            />
            <canvas
              ref={canvasRef}
              className={`device-remote-control__media${
                streamMode === 'h264' && h264Decoder === 'webcodecs' ? '' : ' is-hidden'
              }`}
            />
            {streamMode !== 'h264' && frameUrl ? (
              <img src={frameUrl} alt="设备画面" className="device-remote-control__media" draggable={false} />
            ) : null}
            {!hasFrame ? (
              <div className="device-remote-control__placeholder">
                {cloudError ? (
                  <p className="device-cloud-placeholder__error">{cloudError}</p>
                ) : loadingPhase ? (
                  <DeviceStreamLoading
                    phase={loadingPhase}
                    title={loadingPhase === 'offline' ? offlineTitle : undefined}
                    detail={
                      loadingPhase === 'offline'
                        ? offlineDetail ?? '请确认推流节点在线且设备已 USB 连接'
                        : undefined
                    }
                  />
                ) : null}
              </div>
            ) : null}
            {connected && hasFrame ? <span className="device-remote-control__online" title="已连接" /> : null}
          </div>
        </div>
      </div>
    </div>
  )
}
