import { useCallback, useEffect, useRef, useState } from 'react'
import { getToken } from '@/lib/auth'
import { buildAgentPreviewWsUrl } from '../utils'

export interface AgentPreviewState {
  frameUrl: string
  connected: boolean
  agentOnline: boolean
  error: string | null
}

export function useAgentPreviewStream(agentId: number | null | undefined) {
  const [state, setState] = useState<AgentPreviewState>({
    frameUrl: '',
    connected: false,
    agentOnline: false,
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
    setState((prev) => ({ ...prev, frameUrl: '', connected: false, agentOnline: false }))
  }, [])

  useEffect(() => {
    cleanup()
    if (!agentId) return

    const token = getToken()
    if (!token) {
      setState((prev) => ({ ...prev, error: '请先登录后再查看实时画面' }))
      return
    }

    const ws = new WebSocket(buildAgentPreviewWsUrl(agentId))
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
          const msg = JSON.parse(event.data) as { type?: string; data?: { agentOnline?: boolean } }
          if (msg.type === 'connected') {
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
      const blob = new Blob([event.data], { type: 'image/jpeg' })
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = URL.createObjectURL(blob)
      setState((prev) => ({ ...prev, frameUrl: objectUrlRef.current }))
    }

    ws.onerror = () => {
      setState((prev) => ({
        ...prev,
        error: '实时流连接失败，请确认 Agent 已启动且后端 WebSocket 可访问',
        connected: false,
      }))
    }

    ws.onclose = () => {
      setState((prev) => ({ ...prev, connected: false }))
    }

    return cleanup
  }, [agentId, cleanup])

  return state
}
