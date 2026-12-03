import {
  IconArrowBackUp,
  IconDeviceMobile,
  IconHome,
  IconLayoutGrid,
  IconPower,
  IconRotate,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react'

export type CloudToolbarAction =
  | 'back'
  | 'home'
  | 'recent'
  | 'rotatePortrait'
  | 'rotateLandscape'
  | 'volumeUp'
  | 'volumeMute'
  | 'power'

interface DeviceCloudToolbarProps {
  disabled?: boolean
  onAction: (action: CloudToolbarAction) => void
}

type ToolItem = {
  id: CloudToolbarAction
  label: string
  icon: typeof IconHome
}

const NAV: ToolItem[] = [
  { id: 'back', label: '返回', icon: IconArrowBackUp },
  { id: 'home', label: '主屏', icon: IconHome },
  { id: 'recent', label: '任务', icon: IconLayoutGrid },
]

const DISPLAY: ToolItem[] = [
  { id: 'rotatePortrait', label: '竖屏', icon: IconDeviceMobile },
  { id: 'rotateLandscape', label: '横屏', icon: IconRotate },
]

const SYSTEM: ToolItem[] = [
  { id: 'volumeUp', label: '音量+', icon: IconVolume },
  { id: 'volumeMute', label: '静音', icon: IconVolumeOff },
  { id: 'power', label: '电源', icon: IconPower },
]

function ToolButton({
  item,
  disabled,
  onAction,
}: {
  item: ToolItem
  disabled?: boolean
  onAction: (action: CloudToolbarAction) => void
}) {
  const Icon = item.icon
  return (
    <button
      type="button"
      className="device-cloud-toolbar__btn"
      title={item.label}
      aria-label={item.label}
      disabled={disabled}
      onClick={() => onAction(item.id)}
    >
      <Icon size={20} stroke={1.75} />
      <span className="device-cloud-toolbar__btn-label">{item.label}</span>
    </button>
  )
}

export default function DeviceCloudToolbar({ disabled, onAction }: DeviceCloudToolbarProps) {
  return (
    <aside className="device-cloud-toolbar" aria-label="云真机操作栏">
      <div className="device-cloud-toolbar__group">
        <span className="device-cloud-toolbar__group-title">导航</span>
        {NAV.map((item) => (
          <ToolButton key={item.id} item={item} disabled={disabled} onAction={onAction} />
        ))}
      </div>
      <div className="device-cloud-toolbar__divider" />
      <div className="device-cloud-toolbar__group">
        <span className="device-cloud-toolbar__group-title">屏幕</span>
        {DISPLAY.map((item) => (
          <ToolButton key={item.id} item={item} disabled={disabled} onAction={onAction} />
        ))}
      </div>
      <div className="device-cloud-toolbar__divider" />
      <div className="device-cloud-toolbar__group">
        <span className="device-cloud-toolbar__group-title">系统</span>
        {SYSTEM.map((item) => (
          <ToolButton key={item.id} item={item} disabled={disabled} onAction={onAction} />
        ))}
      </div>
    </aside>
  )
}
