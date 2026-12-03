import { useCallback, useState } from 'react'
import { IconDownload, IconScissors } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import toast from '@/utils/core/toast'
import AppDeviceCloudAPI from '@/api/apptest/device-cloud'

export interface CloudScreenshotItem {
  id: string
  dataUrl: string
  createdAt: number
}

interface DeviceCloudScreenshotsTabProps {
  deviceId: number | null
  ready: boolean
  items: CloudScreenshotItem[]
  onCapture: (item: CloudScreenshotItem) => void
}

export default function DeviceCloudScreenshotsTab({
  deviceId,
  ready,
  items,
  onCapture,
}: DeviceCloudScreenshotsTabProps) {
  const [capturing, setCapturing] = useState(false)

  const capture = useCallback(async () => {
    if (!deviceId || !ready) return
    setCapturing(true)
    try {
      const res = await AppDeviceCloudAPI.screenshot(deviceId)
      if (!res?.image) throw new Error('截屏失败')
      const fmt = res.format || 'jpeg'
      const dataUrl = `data:image/${fmt};base64,${res.image}`
      onCapture({ id: `${Date.now()}`, dataUrl, createdAt: Date.now() })
      toast.success('截屏成功')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '截屏失败')
    } finally {
      setCapturing(false)
    }
  }, [deviceId, onCapture, ready])

  const download = (item: CloudScreenshotItem) => {
    const a = document.createElement('a')
    a.href = item.dataUrl
    a.download = `device-${deviceId}-${item.createdAt}.jpg`
    a.click()
  }

  return (
    <div className="device-cloud-side__screenshots">
      <div className="device-cloud-side__toolbar">
        <Button size="sm" colors="primary" disabled={!ready || capturing} onClick={() => void capture()}>
          <IconScissors size={14} />
          {capturing ? '截屏中…' : '立即截屏'}
        </Button>
      </div>
      {!ready ? (
        <div className="device-cloud-side__hint">请先建立云真机会话</div>
      ) : items.length === 0 ? (
        <div className="device-cloud-side__empty">
          <div className="device-cloud-side__empty-art" aria-hidden />
          <span>暂无截图，点击上方按钮截取</span>
        </div>
      ) : (
        <div className="device-cloud-side__shot-grid">
          {items.map((item) => (
            <div key={item.id} className="device-cloud-side__shot-card">
              <img src={item.dataUrl} alt="设备截图" className="device-cloud-side__shot-img" />
              <div className="device-cloud-side__shot-meta">
                <span>{new Date(item.createdAt).toLocaleString()}</span>
                <button type="button" className="device-cloud-side__shot-dl" onClick={() => download(item)}>
                  <IconDownload size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
