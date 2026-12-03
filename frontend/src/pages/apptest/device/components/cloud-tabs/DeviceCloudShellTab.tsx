import { useState } from 'react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import toast from '@/utils/core/toast'
import AppDeviceCloudAPI from '@/api/apptest/device-cloud'

interface DeviceCloudShellTabProps {
  deviceId: number | null
  ready: boolean
}

export default function DeviceCloudShellTab({ deviceId, ready }: DeviceCloudShellTabProps) {
  const [command, setCommand] = useState('ls /sdcard')
  const [log, setLog] = useState('')
  const [running, setRunning] = useState(false)

  const run = async () => {
    if (!deviceId || !ready) return
    const cmd = command.trim()
    if (!cmd) {
      toast.error('请输入命令')
      return
    }
    setRunning(true)
    try {
      const res = await AppDeviceCloudAPI.shell(deviceId, cmd)
      const chunk = [
        `$ ${cmd}`,
        res?.stdout ? res.stdout : '',
        res?.stderr ? `[stderr] ${res.stderr}` : '',
        res?.error ? `[error] ${res.error}` : '',
        res?.exitCode != null ? `[exit ${res.exitCode}]` : '',
      ]
        .filter(Boolean)
        .join('\n')
      setLog((prev) => (prev ? `${prev}\n\n${chunk}` : chunk))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '执行失败')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="device-cloud-side__console">
      <div className="device-cloud-side__input-row">
        <Input
          value={command}
          disabled={!ready}
          placeholder="Shell 命令，如 pm list packages -3"
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void run()
          }}
        />
        <Button size="sm" colors="primary" disabled={!ready || running} onClick={() => void run()}>
          执行
        </Button>
      </div>
      <Textarea readOnly value={log} className="device-cloud-side__console-output" placeholder="命令历史与输出" rows={18} />
    </div>
  )
}
