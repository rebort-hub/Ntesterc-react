import { useCallback, useEffect, useState } from 'react'
import { IconPlus, IconRefresh, IconRocket } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import toast from '@/utils/core/toast'
import AppDeviceCloudAPI, { type AppDevicePackageItem } from '@/api/apptest/device-cloud'

const APP_EXTENSIONS = ['.apk', '.ipa', '.hap']

interface DeviceCloudAppsTabProps {
  deviceId: number | null
  ready: boolean
}

export default function DeviceCloudAppsTab({ deviceId, ready }: DeviceCloudAppsTabProps) {
  const [apps, setApps] = useState<AppDevicePackageItem[]>([])
  const [loading, setLoading] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [filter, setFilter] = useState('')
  const [dragOver, setDragOver] = useState(false)

  const loadApps = useCallback(async () => {
    if (!deviceId || !ready) return
    setLoading(true)
    try {
      const res = await AppDeviceCloudAPI.listApps(deviceId)
      setApps(res?.apps ?? [])
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载应用列表失败')
    } finally {
      setLoading(false)
    }
  }, [deviceId, ready])

  useEffect(() => {
    void loadApps()
  }, [loadApps])

  const installFiles = async (files: FileList | null) => {
    if (!deviceId || !ready || !files?.length) return
    const list = Array.from(files).filter((f) =>
      APP_EXTENSIONS.some((ext) => f.name.toLowerCase().endsWith(ext)),
    )
    if (!list.length) {
      toast.error('请选择 apk / ipa / hap 文件')
      return
    }
    setInstalling(true)
    try {
      for (const file of list) {
        const res = await AppDeviceCloudAPI.installApp(deviceId, file)
        if (res?.ok) toast.success(`${file.name} 安装成功`)
        else toast.error(res?.message || `${file.name} 安装失败`)
      }
      await loadApps()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '安装失败')
    } finally {
      setInstalling(false)
    }
  }

  const launch = async (pkg: string) => {
    if (!deviceId || !ready) return
    try {
      await AppDeviceCloudAPI.launchApp(deviceId, pkg)
      toast.success('启动指令已下发')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '启动失败')
    }
  }

  const keyword = filter.trim().toLowerCase()
  const filtered = apps.filter((a) => {
    if (!keyword) return true
    return a.packageName.toLowerCase().includes(keyword) || a.label.toLowerCase().includes(keyword)
  })

  return (
    <div className="device-cloud-side__apps">
      <div
        className={`device-cloud-side__upload${dragOver ? ' is-dragover' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          void installFiles(e.dataTransfer.files)
        }}
      >
        <label className="device-cloud-side__upload-inner">
          <input
            type="file"
            accept=".apk,.ipa,.hap"
            multiple
            disabled={!ready || installing}
            className="device-cloud-side__upload-input"
            onChange={(e) => {
              void installFiles(e.target.files)
              e.target.value = ''
            }}
          />
          <span className="device-cloud-side__upload-icon" aria-hidden>
            <IconPlus size={28} stroke={1.5} />
          </span>
          <span className="device-cloud-side__upload-title">
            {installing ? '正在安装…' : '点击或拖拽文件到此处上传'}
          </span>
          <span className="device-cloud-side__upload-hint">支持格式 apk、ipa、hap</span>
        </label>
      </div>

      <div className="device-cloud-side__section-head">
        <h4 className="device-cloud-side__section-title">应用中心</h4>
        <Button size="sm" variant="bordered" colors="secondary" disabled={!ready || loading} onClick={() => void loadApps()}>
          <IconRefresh size={14} />
          刷新
        </Button>
      </div>

      <Input
        value={filter}
        disabled={!ready}
        placeholder="搜索包名"
        onChange={(e) => setFilter(e.target.value)}
      />

      {!ready ? (
        <div className="device-cloud-side__hint">请先建立云真机会话</div>
      ) : loading ? (
        <div className="device-cloud-side__hint">加载中…</div>
      ) : filtered.length === 0 ? (
        <div className="device-cloud-side__empty">
          <div className="device-cloud-side__empty-art" aria-hidden />
          <span>暂无应用</span>
        </div>
      ) : (
        <ul className="device-cloud-side__app-list">
          {filtered.map((app) => (
            <li key={app.packageName} className="device-cloud-side__app-item">
              <div className="device-cloud-side__app-main">
                <span className="device-cloud-side__app-name">{app.label || app.packageName}</span>
                <span className="device-cloud-side__app-pkg">{app.packageName}</span>
              </div>
              <Button size="sm" variant="bordered" colors="primary" onClick={() => void launch(app.packageName)}>
                <IconRocket size={14} />
                启动
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
