import { useCallback, useEffect, useRef, useState } from 'react'
import { getToken } from '@/lib/auth'
import { buildEmbedPreviewWsUrl } from '../utils'

export interface EmbedPreviewState {
  frameUrl: string
  connected: boolean
  error: string | null
}

export function useEmbedPreviewStream(sessionKey: string | null | undefined, enabled: boolean) {
  const [state, setState] = useState<EmbedPreviewState>({
    frameUrl: '',
    connected: false,
    error: null,
  })
  const objectUrlRef = useRef('')
  const wsRef = useRef<WebSocket | null>(null)
  const heartbeatRef = useRef<number | null>(null)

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
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close()
      }
      wsRef.current = null
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = ''
    }
    setState((prev) => ({ ...prev, frameUrl: '', connected: false }))
  }, [])

  useEffect(() => {
    cleanup()
    if (!enabled || !sessionKey) return

    const token = getToken()
    if (!token) {
      setState((prev) => ({ ...prev, error: '请先登录后再查看实时画面' }))
      return
    }

    const ws = new WebSocket(buildEmbedPreviewWsUrl(sessionKey))
    ws.binaryType = 'arraybuffer'
    wsRef.current = ws

    ws.onopen = () => {
      setState((prev) => ({ ...prev, connected: true, error: null }))
      heartbeatRef.current = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send('ping')
      }, 25000)
    }

    ws.onmessage = (event) => {
      if (typeof event.data === 'string') return
      const blob = new Blob([event.data], { type: 'image/jpeg' })
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = URL.createObjectURL(blob)
      setState((prev) => ({ ...prev, frameUrl: objectUrlRef.current }))
    }

    ws.onerror = () => {
      setState((prev) => ({
        ...prev,
        error: '实时画面连接失败，请确认录制已启动',
        connected: false,
      }))
    }

    ws.onclose = () => {
      setState((prev) => ({ ...prev, connected: false }))
    }

    return cleanup
  }, [cleanup, enabled, sessionKey])

  return state
}
