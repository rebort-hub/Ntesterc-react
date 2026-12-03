import { useCallback, useEffect, useState } from 'react'
import { AppAutoAgentAPI } from '@/api/apptest'
import type { AppDeviceControlAction } from '@/api/apptest/types'
import toast from '@/utils/core/toast'

export function useDeviceCloudSession(deviceId: number | null, enabled: boolean) {
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled || deviceId == null) {
      setReady(false)
      setError(null)
      return
    }

    let cancelled = false
    const id = deviceId

    ;(async () => {
      try {
        await AppAutoAgentAPI.acquireSession(id, { mode: 'control', ttlSeconds: 7200 })
        if (!cancelled) {
          setReady(true)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setReady(false)
          setError(err instanceof Error ? err.message : '无法建立云真机会话')
        }
      }
    })()

    return () => {
      cancelled = true
      void AppAutoAgentAPI.releaseSession(id).catch(() => undefined)
      setReady(false)
    }
  }, [deviceId, enabled])

  const sendControl = useCallback(
    async (action: AppDeviceControlAction) => {
      if (deviceId == null || !ready) return false
      try {
        await AppAutoAgentAPI.sendControl(deviceId, action)
        return true
      } catch (err) {
        toast.error(err instanceof Error ? err.message : '操作失败')
        return false
      }
    },
    [deviceId, ready],
  )

  return { ready, error, sendControl }
}
