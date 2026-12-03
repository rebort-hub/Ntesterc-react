import { useCallback, useState } from 'react'
import type { AppAutoDevice } from '@/api/apptest/types'
import { Tabs, TabsContent, TabsItem, TabsList } from '@ntestercui/Tabs'
import DeviceCloudFavoritesTab from './DeviceCloudFavoritesTab'
import DeviceCloudAppsTab from './cloud-tabs/DeviceCloudAppsTab'
import DeviceCloudScreenshotsTab, { type CloudScreenshotItem } from './cloud-tabs/DeviceCloudScreenshotsTab'
import DeviceCloudAdbTab from './cloud-tabs/DeviceCloudAdbTab'
import DeviceCloudPerfTab from './cloud-tabs/DeviceCloudPerfTab'
import DeviceCloudLogcatTab from './cloud-tabs/DeviceCloudLogcatTab'
import DeviceCloudShellTab from './cloud-tabs/DeviceCloudShellTab'
import DeviceCloudAutoTab from './cloud-tabs/DeviceCloudAutoTab'

const SIDE_TABS = [
  { value: 'apps', label: '应用' },
  { value: 'screenshots', label: '截图' },
  { value: 'adb', label: 'adb调试' },
  { value: 'perf', label: '性能' },
  { value: 'logcat', label: 'logcat日志' },
  { value: 'shell', label: '命令行' },
  { value: 'auto', label: '自动化执行' },
  { value: 'favorites', label: '我的收藏' },
] as const

type SideTab = (typeof SIDE_TABS)[number]['value']

interface DeviceCloudSidePanelProps {
  device: AppAutoDevice | null
  projectId: number
  sessionReady: boolean
  devices: AppAutoDevice[]
  favorites: Set<number>
  screenshots: CloudScreenshotItem[]
  onScreenshotCapture: (item: CloudScreenshotItem) => void
  onSelectDevice: (device: AppAutoDevice) => void
}

export default function DeviceCloudSidePanel({
  device,
  projectId,
  sessionReady,
  devices,
  favorites,
  screenshots,
  onScreenshotCapture,
  onSelectDevice,
}: DeviceCloudSidePanelProps) {
  const [tab, setTab] = useState<SideTab>('apps')
  const deviceId = device?.id ?? null
  const platform = device?.platform ?? 'android'

  const handleScreenshotCapture = useCallback(
    (item: CloudScreenshotItem) => {
      onScreenshotCapture(item)
      setTab('screenshots')
    },
    [onScreenshotCapture],
  )

  return (
    <div className="device-cloud-side">
      <Tabs className="device-cloud-side__tabs" value={tab} onValueChange={(v) => setTab(v as SideTab)}>
        <TabsList className="device-cloud-side__tablist">
          {SIDE_TABS.map((t) => (
            <TabsItem key={t.value} value={t.value} className="device-cloud-side__tab">
              {t.label}
            </TabsItem>
          ))}
        </TabsList>

        <TabsContent value="apps" className="device-cloud-side__panel">
          <DeviceCloudAppsTab deviceId={deviceId} ready={sessionReady} />
        </TabsContent>
        <TabsContent value="screenshots" className="device-cloud-side__panel">
          <DeviceCloudScreenshotsTab
            deviceId={deviceId}
            ready={sessionReady}
            items={screenshots}
            onCapture={handleScreenshotCapture}
          />
        </TabsContent>
        <TabsContent value="adb" className="device-cloud-side__panel">
          <DeviceCloudAdbTab deviceId={deviceId} ready={sessionReady} platform={platform} />
        </TabsContent>
        <TabsContent value="perf" className="device-cloud-side__panel">
          <DeviceCloudPerfTab deviceId={deviceId} ready={sessionReady} />
        </TabsContent>
        <TabsContent value="logcat" className="device-cloud-side__panel">
          <DeviceCloudLogcatTab deviceId={deviceId} ready={sessionReady} platform={platform} />
        </TabsContent>
        <TabsContent value="shell" className="device-cloud-side__panel">
          <DeviceCloudShellTab deviceId={deviceId} ready={sessionReady} />
        </TabsContent>
        <TabsContent value="auto" className="device-cloud-side__panel">
          <DeviceCloudAutoTab deviceId={deviceId} projectId={projectId} ready={sessionReady} platform={platform} />
        </TabsContent>
        <TabsContent value="favorites" className="device-cloud-side__panel">
          <DeviceCloudFavoritesTab
            devices={devices}
            favorites={favorites}
            activeDeviceId={deviceId}
            onSelectDevice={onSelectDevice}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}

export type { CloudScreenshotItem }
