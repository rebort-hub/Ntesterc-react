import { IconArrowBackUp, IconHome, IconMenu2 } from '@tabler/icons-react'

interface AppDeviceRecorderDockProps {
  disabled?: boolean
  onBack?: () => void
  onHome?: () => void
  onRecent?: () => void
}

export default function AppDeviceRecorderDock({
  disabled,
  onBack,
  onHome,
  onRecent,
}: AppDeviceRecorderDockProps) {
  return (
    <nav className="app-device-recorder-dock" aria-label="设备导航">
      <button
        type="button"
        className="app-device-recorder-dock__btn"
        title="多任务"
        aria-label="多任务"
        disabled={disabled}
        onClick={onRecent}
      >
        <IconMenu2 size={22} stroke={1.75} />
      </button>
      <button
        type="button"
        className="app-device-recorder-dock__btn app-device-recorder-dock__btn--primary"
        title="主屏"
        aria-label="主屏"
        disabled={disabled}
        onClick={onHome}
      >
        <IconHome size={24} stroke={1.75} />
      </button>
      <button
        type="button"
        className="app-device-recorder-dock__btn"
        title="返回"
        aria-label="返回"
        disabled={disabled}
        onClick={onBack}
      >
        <IconArrowBackUp size={22} stroke={1.75} />
      </button>
    </nav>
  )
}
