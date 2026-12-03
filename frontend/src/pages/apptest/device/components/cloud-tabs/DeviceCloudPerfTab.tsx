import { useEffect, useRef, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Switch from '@ntestercui/Switch'
import toast from '@/utils/core/toast'
import AppDeviceCloudAPI, { type AppDevicePerfSample } from '@/api/apptest/device-cloud'

interface DeviceCloudPerfTabProps {
  deviceId: number | null
  ready: boolean
}

export default function DeviceCloudPerfTab({ deviceId, ready }: DeviceCloudPerfTabProps) {
  const [packageName, setPackageName] = useState('')
  const [monitoring, setMonitoring] = useState(false)
  const [sample, setSample] = useState<AppDevicePerfSample | null>(null)
  const [history, setHistory] = useState<AppDevicePerfSample[]>([])
  const timerRef = useRef<number | null>(null)

  const pullSample = async () => {
    if (!deviceId || !ready) return
    try {
      const res = await AppDeviceCloudAPI.perfSample(deviceId, packageName.trim() || undefined)
      setSample(res)
      if (res?.ok) {
        setHistory((prev) => [res, ...prev].slice(0, 30))
        if (res.packageName && !packageName) setPackageName(res.packageName)
      } else if (res?.error) toast.error(res.error)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '采样失败')
    }
  }

  useEffect(() => {
    if (!monitoring) {
      if (timerRef.current) window.clearInterval(timerRef.current)
      timerRef.current = null
      return
    }
    void pullSample()
    timerRef.current = window.setInterval(() => void pullSample(), 3000)
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monitoring, deviceId, ready, packageName])

  return (
    <div className="device-cloud-side__perf">
      <div className="device-cloud-side__perf-controls">
        <Input
          value={packageName}
          disabled={!ready}
          placeholder="包名（留空自动检测前台应用）"
          onChange={(e) => setPackageName(e.target.value)}
        />
        <label className="device-cloud-side__switch-row">
          <span>实时监控</span>
          <Switch checked={monitoring} disabled={!ready} onCheckedChange={(v) => setMonitoring(v === true)} />
        </label>
        <Button size="sm" colors="primary" disabled={!ready} onClick={() => void pullSample()}>
          立即采样
        </Button>
      </div>

      {!ready ? (
        <div className="device-cloud-side__hint">请先建立云真机会话</div>
      ) : sample ? (
        <div className="device-cloud-side__perf-cards">
          <div className="device-cloud-side__perf-card">
            <span className="device-cloud-side__perf-label">PSS 内存</span>
            <strong>{sample.pssKb != null ? `${sample.pssKb} KB` : '—'}</strong>
          </div>
          <div className="device-cloud-side__perf-card">
            <span className="device-cloud-side__perf-label">CPU 占用</span>
            <strong>{sample.cpuPercent != null ? `${sample.cpuPercent}%` : '—'}</strong>
          </div>
          <div className="device-cloud-side__perf-card is-wide">
            <span className="device-cloud-side__perf-label">采样包名</span>
            <strong>{sample.packageName || '—'}</strong>
          </div>
        </div>
      ) : null}

      {history.length > 0 ? (
        <div className="device-cloud-side__perf-history">
          <h4 className="device-cloud-side__section-title">最近采样</h4>
          <ul>
            {history.map((row, idx) => (
              <li key={`${row.packageName}-${idx}`}>
                PSS {row.pssKb ?? '—'} KB · CPU {row.cpuPercent ?? '—'}% · {row.packageName}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
