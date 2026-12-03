import { useState } from 'react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import toast from '@/utils/core/toast'
import AppDeviceCloudAPI from '@/api/apptest/device-cloud'

const PRESETS = [
  { label: '设备信息', args: ['shell', 'getprop', 'ro.product.model'] },
  { label: '当前 Activity', args: ['shell', 'dumpsys', 'activity', 'activities'] },
  { label: '电池状态', args: ['shell', 'dumpsys', 'battery'] },
  { label: '已连接 WiFi', args: ['shell', 'dumpsys', 'wifi'] },
]

interface DeviceCloudAdbTabProps {
  deviceId: number | null
  ready: boolean
  platform: string
}

export default function DeviceCloudAdbTab({ deviceId, ready, platform }: DeviceCloudAdbTabProps) {
  const [argsText, setArgsText] = useState('shell getprop ro.build.version.release')
  const [output, setOutput] = useState('')
  const [running, setRunning] = useState(false)

  const run = async (args?: string[]) => {
    if (!deviceId || !ready) return
    const parsed =
      args ??
      argsText
        .trim()
        .split(/\s+/)
        .filter(Boolean)
    if (!parsed.length) {
      toast.error('请输入 ADB 参数')
      return
    }
    setRunning(true)
    try {
      const res = await AppDeviceCloudAPI.adb(deviceId, parsed)
      const text = [
        res?.stdout ? `[stdout]\n${res.stdout}` : '',
        res?.stderr ? `[stderr]\n${res.stderr}` : '',
        res?.error ? `[error]\n${res.error}` : '',
        res?.exitCode != null ? `[exit] ${res.exitCode}` : '',
      ]
        .filter(Boolean)
        .join('\n\n')
      setOutput(text || '(无输出)')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '执行失败')
    } finally {
      setRunning(false)
    }
  }

  if (platform !== 'android') {
    return <div className="device-cloud-side__hint">ADB 调试仅支持 Android 设备</div>
  }

  return (
    <div className="device-cloud-side__console">
      <div className="device-cloud-side__preset-row">
        {PRESETS.map((p, idx) => (
          <Button
            key={p.label}
            size="sm"
            variant="bordered"
            colors={idx % 2 === 0 ? 'secondary' : 'warning'}
            disabled={!ready || running}
            onClick={() => void run(p.args)}
          >
            {p.label}
          </Button>
        ))}
      </div>
      <div className="device-cloud-side__input-row">
        <Input
          value={argsText}
          disabled={!ready}
          placeholder="adb 参数，如 shell pm list packages -3"
          onChange={(e) => setArgsText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void run()
          }}
        />
        <Button size="sm" colors="primary" disabled={!ready || running} onClick={() => void run()}>
          执行
        </Button>
      </div>
      <Textarea readOnly value={output} className="device-cloud-side__console-output" placeholder="输出将显示在这里" rows={16} />
    </div>
  )
}
