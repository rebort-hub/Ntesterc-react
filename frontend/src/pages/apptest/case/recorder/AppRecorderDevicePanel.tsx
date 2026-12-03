import type { AppAutoDevice } from '@/api/apptest/types'
import {
  AppDeviceUniversalView,
  type CapturedControlEvent,
} from '../../device/components/AppDeviceUniversalView'

export type { CapturedControlEvent }

interface AppRecorderDevicePanelProps {
  device: AppAutoDevice | null
  enabled: boolean
  recording: boolean
  pickMode?: boolean
  allowInteraction?: boolean
  statusMode?: 'record' | 'debug'
  showRecordingBanner?: boolean
  /** @deprecated 使用 variant="studio" 的 AppDeviceUniversalView */
  embedMode?: boolean
  /** @deprecated */
  embedScrollable?: boolean
  showQuickBar?: boolean
  showFooter?: boolean
  onControl?: (event: CapturedControlEvent) => void | Promise<void>
  onPickCoordinate?: (x: number, y: number) => void | Promise<void>
}

export function AppRecorderDevicePanel({
  device,
  enabled,
  recording,
  pickMode = false,
  allowInteraction = true,
  statusMode = 'record',
  showRecordingBanner = true,
  embedMode = false,
  showQuickBar = true,
  showFooter = true,
  onControl,
  onPickCoordinate,
}: AppRecorderDevicePanelProps) {
  const variant = embedMode ? 'studio' : 'recorder'

  return (
    <AppDeviceUniversalView
      device={device}
      enabled={enabled}
      variant={variant}
      allowInteraction={allowInteraction}
      showMagnify={embedMode}
      showQuickBar={!embedMode && showQuickBar}
      showFooter={!embedMode && showFooter}
      recording={recording}
      pickMode={pickMode}
      statusMode={statusMode}
      showRecordingBanner={showRecordingBanner}
      floatTitle={device ? `${device.name} · 录制画面` : '录制画面'}
      floatHint="放大后可更清晰操作；点击/滑动同步控制设备并写入步骤"
      onControl={onControl}
      onPickCoordinate={onPickCoordinate}
    />
  )
}
