import { useMemo, useState } from 'react'
import { AppAutoDeviceAPI } from '@/api/apptest'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import FormField from '@/components/business/FormField'
import toast from '@/utils/core/toast'
import { enginesForPlatform, type AppExecutionEngineType } from '../../constants/executionEngines'
import {
  DRIVER_TRANSPORT_OPTIONS,
  defaultDriverTransport,
  type AppDriverTransport,
  type DeviceDriverExtra,
} from '../deviceDriverConfig'

export interface DeviceDriverConfigPanelProps {
  platform: string
  deviceId?: number | null
  value: DeviceDriverExtra
  onChange: (next: DeviceDriverExtra) => void
}

export default function DeviceDriverConfigPanel({
  platform,
  deviceId,
  value,
  onChange,
}: DeviceDriverConfigPanelProps) {
  const [probing, setProbing] = useState(false)
  const [probeOk, setProbeOk] = useState<boolean | null>(null)
  const [probeMessage, setProbeMessage] = useState('')

  const engineOptions = useMemo(() => enginesForPlatform(platform), [platform])
  const transportOptions = useMemo(() => {
    const engine = value.executionEngine
    return DRIVER_TRANSPORT_OPTIONS.filter((opt) => {
      if (opt.value === 'appium_server') return engine === 'appium' || platform !== 'harmonyos'
      if (opt.value === 'aitest' || opt.value.startsWith('hypium')) return platform === 'harmonyos'
      return true
    })
  }, [platform, value.executionEngine])

  const setEngine = (engine: string) => {
    const eng = engine as AppExecutionEngineType
    onChange({
      ...value,
      executionEngine: eng,
      driverTransport: defaultDriverTransport(platform, eng),
    })
    setProbeOk(null)
    setProbeMessage('')
  }

  const setTransport = (transport: string) => {
    onChange({ ...value, driverTransport: transport as AppDriverTransport })
    setProbeOk(null)
  }

  const runProbe = async () => {
    setProbing(true)
    setProbeOk(null)
    try {
      const res = await AppAutoDeviceAPI.probeDriver({
        platform,
        device_id: deviceId ?? undefined,
        execution_engine: value.executionEngine,
        driver_transport: value.driverTransport,
        appium_server: value.appiumServer,
        aitest_server: value.aitestServer,
        hypium_server: value.hypiumServer,
      })
      const data = (res as { data?: { ok?: boolean; message?: string } })?.data ?? res
      const ok = Boolean((data as { ok?: boolean }).ok)
      const message = String((data as { message?: string }).message || (ok ? '连接成功' : '连接失败'))
      setProbeOk(ok)
      setProbeMessage(message)
      if (ok) toast.success(message)
      else toast.error(message)
    } catch (error) {
      const msg = error instanceof Error ? error.message : '探测失败'
      setProbeOk(false)
      setProbeMessage(msg)
      toast.error(msg)
    } finally {
      setProbing(false)
    }
  }

  const transportHint =
    transportOptions.find((o) => o.value === value.driverTransport)?.hint ?? ''

  return (
    <div className="app-device-driver-config">
      <p className="app-device-driver-config__lead">
        云平台执行 Appium / Hypium 时，请填写办公网或 Agent 节点上可被访问的服务地址，并测试连通性。
      </p>
      <FormField name="默认执行引擎">
        <Select
          value={value.executionEngine ?? ''}
          onValueChange={setEngine}
          placeholder="按平台默认"
          items={engineOptions.map((o) => ({ id: o.value, label: o.label, value: o.value }))}
        />
      </FormField>
      <FormField name="驱动接入方式">
        <Select
          value={value.driverTransport ?? defaultDriverTransport(platform, value.executionEngine)}
          onValueChange={setTransport}
          items={transportOptions.map((o) => ({ id: o.value, label: o.label, value: o.value }))}
        />
        {transportHint ? <p className="app-device-driver-config__hint">{transportHint}</p> : null}
      </FormField>

      {(value.driverTransport === 'appium_server' || value.executionEngine === 'appium') && (
        <>
          <FormField name="Appium Server 地址">
            <Input
              value={value.appiumServer ?? ''}
              onChange={(e) => onChange({ ...value, appiumServer: e.target.value })}
              placeholder="http://192.168.1.10:4723 或 https://appium.company.com"
            />
          </FormField>
          {platform === 'android' && (
            <FormField name="App Package（可选）">
              <Input
                value={value.appPackage ?? ''}
                onChange={(e) => onChange({ ...value, appPackage: e.target.value })}
                placeholder="com.example.app"
              />
            </FormField>
          )}
          {platform === 'ios' && (
            <FormField name="Bundle ID（可选）">
              <Input
                value={value.bundleId ?? ''}
                onChange={(e) => onChange({ ...value, bundleId: e.target.value })}
                placeholder="com.example.ios"
              />
            </FormField>
          )}
        </>
      )}

      {value.driverTransport === 'aitest' && (
        <FormField name="AiTest / uitest 端点">
          <Input
            value={value.aitestServer ?? ''}
            onChange={(e) => onChange({ ...value, aitestServer: e.target.value })}
            placeholder="Agent 内网 IP:8012（hdc fport 转发后）"
          />
        </FormField>
      )}

      {(value.driverTransport === 'hypium_gateway' || value.executionEngine === 'hypium') && (
        <FormField name="Hypium 网关地址">
          <Input
            value={value.hypiumServer ?? ''}
            onChange={(e) => onChange({ ...value, hypiumServer: e.target.value })}
            placeholder="http://192.168.1.10:8001"
          />
        </FormField>
      )}

      <div className="app-device-driver-config__actions">
        <Button size="sm" variant="bordered" colors="secondary" disabled={probing} onClick={() => void runProbe()}>
          {probing ? '测试中…' : '测试连接'}
        </Button>
        {probeOk != null && (
          <Tag size="sm" bordered colors={probeOk ? 'success' : 'danger'}>
            {probeMessage || (probeOk ? '可达' : '不可达')}
          </Tag>
        )}
      </div>
    </div>
  )
}
