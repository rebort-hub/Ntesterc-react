import { useCallback, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { AppAutoDevice, AppDeviceControlAction } from '@/api/apptest/types'
import {
  getAppDeviceUnavailableMessage,
  isAppDeviceUnavailable,
} from '../deviceCatalog'
import { useAppDevicePreviewStream } from './useAppDevicePreviewStream'
import { useDeviceCloudSession } from './useDeviceCloudSession'
import { normalizePortraitShellSize, useDeviceStreamSize } from './useDeviceStreamSize'

export type AppDeviceLoadingPhase = 'session' | 'connect' | 'stream' | 'decode' | 'offline' | 'ready'

export type AppDevicePhoneSizeMode = 'natural' | 'natural-scroll' | 'recorder' | 'fit'

export function computePhoneFrameStyle(
  phoneW: number,
  phoneH: number,
  mode: AppDevicePhoneSizeMode,
): CSSProperties {
  const pw = phoneW > 0 ? phoneW : 1080
  const ph = phoneH > 0 ? phoneH : 1920
  const vars = {
    ['--phone-w' as string]: pw,
    ['--phone-h' as string]: ph,
  }
  const baseWidth =
    mode === 'recorder'
      ? pw >= ph
        ? 520
        : 380
      : mode === 'natural-scroll'
        ? pw >= ph
          ? 480
          : 320
        : pw >= ph
          ? 420
          : 300
  if (mode === 'fit') {
    return vars
  }
  let width = baseWidth
  let height = Math.round((width * ph) / pw)
  if (mode === 'natural') {
    const maxHeight = Math.min(Math.round(window.innerHeight * 0.68), 760)
    if (height > maxHeight) {
      height = maxHeight
      width = Math.round((height * pw) / ph)
    }
  }
  return {
    ...vars,
    width,
    height,
    minWidth: width,
    maxWidth: width,
    minHeight: height,
    maxHeight: height,
  }
}

export interface UseAppDeviceScreenOptions {
  device: AppAutoDevice | null
  enabled: boolean
  allowInteraction?: boolean
  phoneSizeMode?: AppDevicePhoneSizeMode
  forceOffline?: boolean
  forceOfflineTitle?: string
  forceOfflineDetail?: string
}

export function useAppDeviceScreen({
  device,
  enabled,
  allowInteraction = true,
  phoneSizeMode = 'natural',
  forceOffline = false,
  forceOfflineTitle,
  forceOfflineDetail,
}: UseAppDeviceScreenOptions) {
  const deviceId = device?.id ?? null
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const displayRef = useRef<HTMLDivElement | null>(null)
  const [rotateTick, setRotateTick] = useState(0)

  const deviceUnavailable = forceOffline || isAppDeviceUnavailable(device)
  const active = enabled && deviceId != null && !deviceUnavailable
  const cloud = useDeviceCloudSession(deviceId, active)
  const stream = useAppDevicePreviewStream(deviceId, videoRef, canvasRef, active && cloud.ready)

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

  const loadingPhase = useMemo((): AppDeviceLoadingPhase | null => {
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

  const offlineTitle = forceOffline
    ? forceOfflineTitle || '设备已离线'
    : deviceUnavailable
      ? getAppDeviceUnavailableMessage(device)
      : cloud.error
        ? '无法建立云真机会话'
        : '推流节点离线'

  const offlineDetail = forceOffline
    ? forceOfflineDetail || '请先在设备管理页确认 USB 连接与推流节点在线'
    : deviceUnavailable
      ? !device
        ? '请先在上方选择要录制的设备'
        : '请先在设备管理页确认 USB 连接与推流节点在线'
      : cloud.error
        ? cloud.error
        : '请确认推流节点在线且设备已 USB 连接'

  const interactive = cloud.ready && hasFrame && deviceId != null && allowInteraction

  const statusDot = hasFrame && cloud.ready ? 'on' : stream.connected ? 'warn' : 'off'

  const shellSize = useMemo(() => {
    if (hasFrame) return { w: streamSize.w, h: streamSize.h }
    return normalizePortraitShellSize(device, stream.deviceMeta.resolution)
  }, [device, hasFrame, stream.deviceMeta.resolution, streamSize.h, streamSize.w])

  const phoneFrameStyle = useMemo(
    () => computePhoneFrameStyle(shellSize.w, shellSize.h, phoneSizeMode),
    [phoneSizeMode, shellSize.h, shellSize.w],
  )

  const sendControl = useCallback(
    async (action: AppDeviceControlAction) => {
      if (!interactive) return false
      return cloud.sendControl(action)
    },
    [cloud, interactive],
  )

  const rotateScreen = useCallback(async () => {
    if (!interactive) return
    const orientation = streamSize.w > streamSize.h ? 0 : 1
    setRotateTick((t) => t + 1)
    await cloud.sendControl({ action: 'rotate', orientation })
  }, [cloud, interactive, streamSize.h, streamSize.w])

  return {
    deviceId,
    videoRef,
    canvasRef,
    displayRef,
    cloud,
    stream,
    streamSize,
    shellSize,
    hasFrame,
    loadingPhase,
    offlineTitle,
    offlineDetail,
    interactive,
    statusDot,
    phoneFrameStyle,
    sendControl,
    rotateScreen,
    deviceUnavailable,
  }
}
