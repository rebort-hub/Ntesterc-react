import type { AppAutoDevice } from '@/api/apptest/types'
import Tag from '@ntestercui/Tag'
import { getConnectionBadge, getDeviceSystemLabel, listFavoriteDevices, summarizeConnectionStats } from '../deviceCatalog'

interface DeviceCloudFavoritesTabProps {
  devices: AppAutoDevice[]
  favorites: Set<number>
  activeDeviceId: number | null
  onSelectDevice: (device: AppAutoDevice) => void
}

export default function DeviceCloudFavoritesTab({
  devices,
  favorites,
  activeDeviceId,
  onSelectDevice,
}: DeviceCloudFavoritesTabProps) {
  const favoriteRows = listFavoriteDevices(devices, favorites)
  const stats = summarizeConnectionStats(favoriteRows)

  if (favoriteRows.length === 0) {
    return (
      <div className="device-cloud-side__favorites">
        <div className="device-cloud-side__empty">
          <div className="device-cloud-side__empty-art" aria-hidden />
          <span>暂无收藏设备</span>
          <span className="device-cloud-side__placeholder-hint">在设备列表中点击星标即可收藏</span>
        </div>
      </div>
    )
  }

  return (
    <div className="device-cloud-side__favorites">
      <div className="app-device-catalog__stats device-cloud-side__fav-stats">
        <span>
          共 <strong>{stats.total}</strong> 台
        </span>
        <span className="app-device-catalog__stat-dot is-online">
          空闲 <strong>{stats.online}</strong>
        </span>
        <span className="app-device-catalog__stat-dot is-busy">
          使用中 <strong>{stats.busy}</strong>
        </span>
        <span className="app-device-catalog__stat-dot is-offline">
          离线 <strong>{stats.offline}</strong>
        </span>
      </div>
      <ul className="device-cloud-side__fav-list">
        {favoriteRows.map((row) => {
          const badge = getConnectionBadge(row)
          const isActive = row.id === activeDeviceId
          return (
            <li key={row.id}>
              <button
                type="button"
                className={`device-cloud-side__fav-item${isActive ? ' is-active' : ''}`}
                onClick={() => onSelectDevice(row)}
              >
                <div className="device-cloud-side__fav-main">
                  <span className="device-cloud-side__fav-name">
                    {row.name || row.device_name || row.udid}
                    {isActive ? <span className="device-cloud-side__fav-current">当前</span> : null}
                  </span>
                  <span className="device-cloud-side__fav-meta">
                    {row.brand ? `${row.brand} · ` : ''}
                    {getDeviceSystemLabel(row)}
                  </span>
                </div>
                <Tag size="sm" colors={badge.tone}>
                  {badge.label}
                </Tag>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
