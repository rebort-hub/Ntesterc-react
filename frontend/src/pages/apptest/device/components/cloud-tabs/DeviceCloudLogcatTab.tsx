import { useEffect, useRef, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Switch from '@ntestercui/Switch'
import toast from '@/utils/core/toast'
import AppDeviceCloudAPI from '@/api/apptest/device-cloud'

interface DeviceCloudLogcatTabProps {
  deviceId: number | null
  ready: boolean
  platform: string
}

export default function DeviceCloudLogcatTab({ deviceId, ready, platform }: DeviceCloudLogcatTabProps) {
  const [running, setRunning] = useState(false)
  const [filter, setFilter] = useState('')
  const [lines, setLines] = useState<string[]>([])
  const offsetRef = useRef(0)
  const pollRef = useRef<number | null>(null)
  const boxRef = useRef<HTMLPreElement | null>(null)

  const poll = async () => {
    if (!deviceId) return
    try {
      const res = await AppDeviceCloudAPI.logcatLines(deviceId, offsetRef.current)
      const next = res?.lines ?? []
      if (next.length) {
        offsetRef.current = res?.total ?? offsetRef.current + next.length
        setLines((prev) => [...prev, ...next].slice(-5000))
      }
    } catch {
      /* ignore poll errors */
    }
  }

  useEffect(() => {
    if (!running || !deviceId) {
      if (pollRef.current) window.clearInterval(pollRef.current)
      pollRef.current = null
      return
    }
    void poll()
    pollRef.current = window.setInterval(() => void poll(), 1500)
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current)
    }
  }, [running, deviceId])

  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight
  }, [lines])

  const start = async () => {
    if (!deviceId || !ready) return
    try {
      await AppDeviceCloudAPI.logcatStart(deviceId)
      offsetRef.current = 0
      setLines([])
      setRunning(true)
      toast.success('Logcat 已启动')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '启动失败')
    }
  }

  const stop = async () => {
    if (!deviceId) return
    setRunning(false)
    try {
      await AppDeviceCloudAPI.logcatStop(deviceId)
    } catch {
      /* ignore */
    }
  }

  const keyword = filter.trim().toLowerCase()
  const visible = keyword ? lines.filter((l) => l.toLowerCase().includes(keyword)) : lines

  if (platform !== 'android') {
    return <div className="device-cloud-side__hint">Logcat 仅支持 Android 设备</div>
  }

  return (
    <div className="device-cloud-side__logcat">
      <div className="device-cloud-side__logcat-toolbar">
        <label className="device-cloud-side__switch-row">
          <span>采集</span>
          <Switch
            checked={running}
            disabled={!ready}
            onCheckedChange={(v) => {
              if (v === true) void start()
              else void stop()
            }}
          />
        </label>
        <Input value={filter} placeholder="过滤关键字" onChange={(e) => setFilter(e.target.value)} />
        <Button size="sm" variant="bordered" colors="warning" onClick={() => setLines([])}>
          清空
        </Button>
      </div>
      {!ready ? (
        <div className="device-cloud-side__hint">请先建立云真机会话</div>
      ) : (
        <pre ref={boxRef} className="device-cloud-side__logcat-view">
          {visible.length ? visible.join('\n') : running ? '等待日志…' : '点击采集开关开始 Logcat'}
        </pre>
      )}
    </div>
  )
}
