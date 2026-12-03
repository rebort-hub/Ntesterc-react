/**
 * APP 设备 WebSocket 实时画面
 * scrcpy H.264 主路径：HTTPS→WebCodecs，HTTP→JMuxer/MSE
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { getToken } from '@/lib/auth'
import { H264JmuxerPlayer } from '@/utils/modules/apptest/h264-jmuxer-player'
import { preferredH264Decoder } from '@/utils/modules/apptest/stream-capability'
import {
  FRAME_H264,
  FRAME_JPEG,
  FRAME_META,
  buildAvcCDescription,
  configToAvcCDescription,
  extractNals,
  parseAvccCodec,
} from '@/utils/modules/apptest/h264-nal-utils'
import { buildAppDevicePreviewWsUrl } from '../../utils'

export { canUseWebCodecsH264 } from '@/utils/modules/apptest/stream-capability'

function toAvccSample(payload: Uint8Array, isKey: boolean): Uint8Array {
  const nals = extractNals(payload)
  if (!nals.length) return payload
  const use = nals.filter((n) => {
    const t = n[0] & 0x1f
    if (t === 6 || t === 9) return false
    if (isKey) return t === 1 || t === 5 || t === 7 || t === 8
    return t === 1 || t === 5
  })
  const list = use.length ? use : nals
  const total = list.reduce((sum, nal) => sum + 4 + nal.length, 0)
  const out = new Uint8Array(total)
  let o = 0
  for (const nal of list) {
    const nlen = nal.length
    out[o++] = (nlen >> 24) & 0xff
    out[o++] = (nlen >> 16) & 0xff
    out[o++] = (nlen >> 8) & 0xff
    out[o++] = nlen & 0xff
    out.set(nal, o)
    o += nlen
  }
  return out
}

class H264CanvasPlayer {
  private decoder: VideoDecoder | null = null
  private configured = false
  private needsKeyframe = true
  private timestamp = 0
  private lastAvcc: Uint8Array | null = null
  onDecoded: (() => void) | null = null
  onFatal: (() => void) | null = null

  constructor(private canvas: HTMLCanvasElement) {}

  private isKeyframePayload(payload: Uint8Array, flagged: boolean): boolean {
    if (flagged) return true
    return extractNals(payload).some((n) => (n[0] & 0x1f) === 5)
  }

  private resetDecoder() {
    this.configured = false
    this.needsKeyframe = true
    if (this.decoder) {
      try {
        this.decoder.close()
      } catch {
        /* ignore */
      }
      this.decoder = null
    }
  }

  private canDecode(): boolean {
    return !!this.decoder && this.decoder.state === 'configured'
  }

  private ensureDecoder(avcc: Uint8Array) {
    if (!('VideoDecoder' in window)) return
    const ctx = this.canvas.getContext('2d')
    if (!ctx) return
    this.lastAvcc = avcc
    this.resetDecoder()
    const codec = parseAvccCodec(avcc)
    try {
      this.decoder = new VideoDecoder({
        output: (frame) => {
          if (this.canvas.width !== frame.displayWidth || this.canvas.height !== frame.displayHeight) {
            this.canvas.width = frame.displayWidth
            this.canvas.height = frame.displayHeight
          }
          ctx.drawImage(frame, 0, 0)
          frame.close()
          this.onDecoded?.()
        },
        error: (e) => {
          console.warn('[H264/WebCodecs] decode error', e)
          this.resetDecoder()
          this.onFatal?.()
        },
      })
      this.decoder.configure({
        codec,
        description: avcc,
        optimizeForLatency: true,
        hardwareAcceleration: 'no-preference',
      })
      this.configured = this.decoder.state === 'configured'
      this.needsKeyframe = true
      if (!this.configured) this.onFatal?.()
    } catch (e) {
      console.warn('[H264/WebCodecs] configure failed', codec, e)
      this.resetDecoder()
      this.onFatal?.()
    }
  }

  feed(view: Uint8Array) {
    const frameType = view[0]
    if (frameType === FRAME_META) {
      const w = (view[2] << 24) | (view[3] << 16) | (view[4] << 8) | view[5]
      const h = (view[6] << 24) | (view[7] << 16) | (view[8] << 8) | view[9]
      if (w > 0 && h > 0) {
        this.canvas.width = w
        this.canvas.height = h
      }
      return
    }
    if (frameType !== FRAME_H264) return

    const flags = view[1]
    const payload = view.subarray(2)
    const isConfig = (flags & 0x01) !== 0
    const isKey = (flags & 0x02) !== 0
    if (isConfig) {
      const avcc = configToAvcCDescription(payload)
      if (avcc) this.ensureDecoder(avcc)
      return
    }
    if (!this.canDecode()) {
      const nals = extractNals(payload)
      const sps = nals.find((n) => (n[0] & 0x1f) === 7)
      const pps = nals.find((n) => (n[0] & 0x1f) === 8)
      if (sps && pps) this.ensureDecoder(buildAvcCDescription(sps, pps))
      else if (this.lastAvcc) this.ensureDecoder(this.lastAvcc)
      if (!this.canDecode()) return
    }
    const key = this.isKeyframePayload(payload, isKey)
    if (this.needsKeyframe && !key) return
    this.needsKeyframe = false
    this.timestamp += 33_000
    const sample = toAvccSample(payload, key)
    if (!sample.length || !this.decoder) return
    if (this.decoder.state === 'closed') {
      this.resetDecoder()
      if (this.lastAvcc) this.ensureDecoder(this.lastAvcc)
      if (!this.canDecode()) return
      this.needsKeyframe = true
      if (!key) return
    }
    try {
      this.decoder.decode(
        new EncodedVideoChunk({
          type: key ? 'key' : 'delta',
          timestamp: this.timestamp,
          data: sample,
        }),
      )
    } catch (e) {
      console.warn('[H264/WebCodecs] decode chunk error', e)
      this.resetDecoder()
      this.needsKeyframe = true
      this.onFatal?.()
    }
  }

  destroy() {
    try {
      this.decoder?.close()
    } catch {
      /* ignore */
    }
    this.decoder = null
    this.configured = false
  }
}

type H264Player = {
  feed: (view: Uint8Array) => void
  destroy: () => void
}

export interface AppDevicePreviewStreamState {
  frameUrl: string
  streamMode: 'h264' | 'jpeg' | ''
  h264Decoder: 'webcodecs' | 'mse' | ''
  connected: boolean
  agentOnline: boolean
  deviceMeta: { udid?: string; platform?: string; resolution?: string }
  hasDecodedFrame: boolean
  error: string | null
}

const INITIAL_STATE: AppDevicePreviewStreamState = {
  frameUrl: '',
  streamMode: '',
  h264Decoder: '',
  connected: false,
  agentOnline: false,
  deviceMeta: {},
  hasDecodedFrame: false,
  error: null,
}

export function useAppDevicePreviewStream(
  deviceId: number | null,
  videoRef: RefObject<HTMLVideoElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  enabled = true,
) {
  const [state, setState] = useState<AppDevicePreviewStreamState>(INITIAL_STATE)

  const wsRef = useRef<WebSocket | null>(null)
  const heartbeatRef = useRef<number | null>(null)
  const objectUrlRef = useRef('')
  const h264PlayerRef = useRef<H264Player | null>(null)
  const pendingH264Ref = useRef<Uint8Array[]>([])
  const recentH264Ref = useRef<Uint8Array[]>([])
  const activeDecoderKindRef = useRef<'webcodecs' | 'mse'>(preferredH264Decoder())
  const webcodecsFailedRef = useRef(false)

  const cleanup = useCallback(() => {
    if (heartbeatRef.current) {
      window.clearInterval(heartbeatRef.current)
      heartbeatRef.current = null
    }
    const ws = wsRef.current
    if (ws) {
      ws.onopen = null
      ws.onmessage = null
      ws.onclose = null
      ws.onerror = null
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) ws.close()
      wsRef.current = null
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = ''
    }
    h264PlayerRef.current?.destroy()
    h264PlayerRef.current = null
    pendingH264Ref.current = []
    recentH264Ref.current = []
    activeDecoderKindRef.current = preferredH264Decoder()
    webcodecsFailedRef.current = false
    setState(INITIAL_STATE)
  }, [])

  useEffect(() => {
    cleanup()
    if (!enabled || deviceId == null) return

    const token = getToken()
    if (!token) {
      setState((prev) => ({ ...prev, error: '请先登录后再查看实时画面' }))
      return
    }

    const onH264Decoded = () => {
      setState((prev) => (prev.hasDecodedFrame ? prev : { ...prev, hasDecodedFrame: true }))
    }

    const replayToPlayer = (player: H264Player) => {
      for (const frame of recentH264Ref.current.slice(-90)) player.feed(frame)
    }

    const fallbackToMse = () => {
      if (webcodecsFailedRef.current || activeDecoderKindRef.current === 'mse') return
      webcodecsFailedRef.current = true
      activeDecoderKindRef.current = 'mse'
      setState((prev) => ({ ...prev, h264Decoder: 'mse' }))
      console.warn('[H264] WebCodecs 解码失败，已切换 JMuxer/MSE')
      h264PlayerRef.current?.destroy()
      const video = videoRef.current
      if (!video) return
      const player = new H264JmuxerPlayer(video, onH264Decoded)
      h264PlayerRef.current = player
      replayToPlayer(player)
    }

    const setJpegFrame = (jpeg: Uint8Array) => {
      const blob = new Blob([jpeg], { type: 'image/jpeg' })
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = URL.createObjectURL(blob)
      setState((prev) => ({
        ...prev,
        streamMode: 'jpeg',
        h264Decoder: '',
        hasDecodedFrame: true,
        frameUrl: objectUrlRef.current,
        agentOnline: true,
      }))
    }

    const createH264Player = (
      video: HTMLVideoElement | null,
      canvas: HTMLCanvasElement | null,
    ): H264Player | null => {
      if (activeDecoderKindRef.current === 'webcodecs' && canvas) {
        setState((prev) => ({ ...prev, h264Decoder: 'webcodecs' }))
        const player = new H264CanvasPlayer(canvas)
        player.onDecoded = onH264Decoded
        player.onFatal = fallbackToMse
        return player
      }
      if (activeDecoderKindRef.current === 'mse' && video) {
        setState((prev) => ({ ...prev, h264Decoder: 'mse' }))
        return new H264JmuxerPlayer(video, onH264Decoded)
      }
      return null
    }

    const flushPendingH264 = (video: HTMLVideoElement | null, canvas: HTMLCanvasElement | null) => {
      if (!pendingH264Ref.current.length) return
      if (!h264PlayerRef.current) h264PlayerRef.current = createH264Player(video, canvas)
      if (!h264PlayerRef.current) return
      const frames = pendingH264Ref.current.splice(0, pendingH264Ref.current.length)
      for (const frame of frames) h264PlayerRef.current.feed(frame)
    }

    const handleBinary = (data: ArrayBuffer) => {
      const view = new Uint8Array(data)
      if (view[0] === 0xff && view[1] === 0xd8) {
        setJpegFrame(view)
        return
      }

      const frameType = view[0]
      if (frameType === FRAME_H264 || frameType === FRAME_META) {
        setState((prev) => ({
          ...prev,
          agentOnline: true,
          streamMode: 'h264',
          h264Decoder: activeDecoderKindRef.current === 'webcodecs' ? 'webcodecs' : 'mse',
        }))
        recentH264Ref.current.push(new Uint8Array(view))
        if (recentH264Ref.current.length > 120) recentH264Ref.current.shift()
        const video = videoRef.current
        const canvas = canvasRef.current
        if (
          (activeDecoderKindRef.current === 'mse' && !video) ||
          (activeDecoderKindRef.current === 'webcodecs' && !canvas)
        ) {
          pendingH264Ref.current.push(new Uint8Array(view))
          if (pendingH264Ref.current.length > 120) pendingH264Ref.current.shift()
          return
        }
        flushPendingH264(video, canvas)
        if (!h264PlayerRef.current) h264PlayerRef.current = createH264Player(video, canvas)
        h264PlayerRef.current?.feed(view)
        return
      }
      if (frameType === FRAME_JPEG) setJpegFrame(view.subarray(2))
    }

    const ws = new WebSocket(buildAppDevicePreviewWsUrl(deviceId))
    ws.binaryType = 'arraybuffer'
    wsRef.current = ws

    ws.onopen = () => {
      setState((prev) => ({ ...prev, connected: true, error: null }))
      heartbeatRef.current = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send('ping')
      }, 25000)
    }

    ws.onmessage = (event) => {
      if (typeof event.data === 'string') {
        try {
          const msg = JSON.parse(event.data) as {
            type?: string
            data?: {
              agentOnline?: boolean
              udid?: string
              platform?: string
              resolution?: string
            }
          }
          if (msg?.type === 'connected') {
            setState((prev) => ({
              ...prev,
              agentOnline: Boolean(msg.data?.agentOnline),
              deviceMeta: {
                udid: msg.data?.udid,
                platform: msg.data?.platform,
                resolution: msg.data?.resolution,
              },
            }))
          } else if (msg?.type === 'agent_status') {
            setState((prev) => ({
              ...prev,
              agentOnline: Boolean(msg.data?.agentOnline),
            }))
          }
        } catch {
          /* ignore */
        }
        return
      }
      handleBinary(event.data as ArrayBuffer)
    }

    ws.onclose = () => {
      setState((prev) => ({ ...prev, connected: false }))
    }

    ws.onerror = () => {
      setState((prev) => ({ ...prev, error: prev.error || '预览连接异常' }))
    }

    return cleanup
  }, [canvasRef, cleanup, deviceId, enabled, videoRef])

  return state
}
