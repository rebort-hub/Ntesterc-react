import {
  IconArrowBackUp,
  IconArrowsMaximize,
  IconHome,
  IconLayoutGrid,
  IconLock,
  IconMicrophone,
  IconPhoto,
  IconPower,
  IconRotate,
  IconScissors,
  IconTypography,
  IconVolume,
  IconVolume2,
  IconVolumeOff,
  IconWifi,
} from '@tabler/icons-react'
import type { CloudToolbarAction } from './DeviceCloudToolbar'

export type QuickBarAction =
  | CloudToolbarAction
  | 'rotateToggle'
  | 'screenshot'
  | 'lock'
  | 'magnify'
  | 'textInput'
  | 'gallery'
  | 'microphone'
  | 'volumeDown'

interface DeviceCloudQuickBarProps {
  disabled?: boolean
  placement?: 'left' | 'right'
  layout?: 'default' | 'recorder'
  onAction: (action: QuickBarAction) => void
}

type QuickItem = {
  id: QuickBarAction
  label: string
  icon: typeof IconHome
  stub?: boolean
}

const ITEMS_DEFAULT: QuickItem[] = [
  { id: 'lock', label: '锁屏', icon: IconLock, stub: true },
  { id: 'back', label: '返回', icon: IconArrowBackUp },
  { id: 'home', label: '主屏', icon: IconHome },
  { id: 'recent', label: '任务', icon: IconLayoutGrid },
  { id: 'rotateToggle', label: '旋转屏幕', icon: IconRotate },
  { id: 'screenshot', label: '截图', icon: IconScissors },
  { id: 'volumeUp', label: '音量+', icon: IconVolume },
  { id: 'volumeMute', label: '静音', icon: IconVolumeOff },
  { id: 'power', label: '电源', icon: IconPower },
]

const ITEMS_RECORDER: QuickItem[] = [
  { id: 'rotateToggle', label: '旋转屏幕', icon: IconRotate },
  { id: 'screenshot', label: '截图', icon: IconScissors, stub: true },
  { id: 'textInput', label: '文本', icon: IconTypography, stub: true },
  { id: 'gallery', label: '相册', icon: IconPhoto, stub: true },
  { id: 'microphone', label: '麦克风', icon: IconMicrophone, stub: true },
  { id: 'magnify', label: '放大画面', icon: IconArrowsMaximize },
  { id: 'volumeUp', label: '音量+', icon: IconVolume },
  { id: 'volumeDown', label: '音量-', icon: IconVolume2, stub: true },
  { id: 'volumeMute', label: '静音', icon: IconVolumeOff },
]

function QuickButton({
  item,
  disabled,
  onAction,
}: {
  item: QuickItem
  disabled?: boolean
  onAction: (action: QuickBarAction) => void
}) {
  const Icon = item.icon
  const isDisabled = disabled || item.stub
  return (
    <button
      type="button"
      className="device-cloud-quickbar__btn"
      title={item.stub ? `${item.label}（即将支持）` : item.label}
      aria-label={item.label}
      disabled={isDisabled}
      onClick={() => {
        if (!item.stub) onAction(item.id)
      }}
    >
      <Icon size={18} stroke={1.75} />
    </button>
  )
}


export default function DeviceCloudQuickBar({
  disabled,
  placement = 'left',
  layout = 'default',
  onAction,
}: DeviceCloudQuickBarProps) {
  const items = layout === 'recorder' ? ITEMS_RECORDER : ITEMS_DEFAULT

  return (
    <aside
      className={`device-cloud-quickbar device-cloud-quickbar--${placement}${
        layout === 'recorder' ? ' device-cloud-quickbar--recorder' : ''
      }`}
      aria-label="设备快捷操作"
    >
      <div className="device-cloud-quickbar__top">
        {layout === 'recorder' ? (
          <>
            <QuickButton
              item={{ id: 'lock', label: '锁屏', icon: IconLock, stub: true }}
              disabled={disabled}
              onAction={onAction}
            />
            <QuickButton
              item={{ id: 'lock', label: '网络', icon: IconWifi, stub: true }}
              disabled={disabled}
              onAction={onAction}
            />
          </>
        ) : (
          <QuickButton
            item={{ id: 'lock', label: '网络', icon: IconWifi, stub: true }}
            disabled={disabled}
            onAction={onAction}
          />
        )}
      </div>
      <div className="device-cloud-quickbar__main">
        {items.map((item) => (
          <QuickButton key={item.id} item={item} disabled={disabled} onAction={onAction} />
        ))}
      </div>
    </aside>
  )
}
