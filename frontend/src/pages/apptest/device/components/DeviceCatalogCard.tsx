import { useState } from 'react'
import { IconStar, IconStarFilled } from '@tabler/icons-react'
import Tag from '@ntestercui/Tag'
import { Button } from '@ntestercui/Button'
import type { AppAutoDevice } from '@/api/apptest/types'
import { getConnectionBadge, getDeviceResolution, getDeviceSystemLabel } from '../deviceCatalog'

interface DeviceCatalogCardProps {
  device: AppAutoDevice
  isFavorite?: boolean
  onUse?: (device: AppAutoDevice) => void
  onEdit?: (device: AppAutoDevice) => void
  onRefresh?: (device: AppAutoDevice) => void
  onToggleFavorite?: (device: AppAutoDevice) => void
}

export default function DeviceCatalogCard({
  device,
  isFavorite = false,
  onUse,
  onEdit,
  onRefresh,
  onToggleFavorite,
}: DeviceCatalogCardProps) {
  const [imgError, setImgError] = useState(false)
  const badge = getConnectionBadge(device)
  const resolution = getDeviceResolution(device) || '—'
  const canUse = device.connection_status === 'online' && Boolean(device.agent_host_id)
  const showImage = Boolean(device.file_path) && !imgError

  return (
    <article className="app-device-card app-device-card--compact">
      <header className="app-device-card__header">
        <h4 className="app-device-card__title" title={device.name}>
          {device.name}
        </h4>
        <div className="app-device-card__header-actions">
          <button
            type="button"
            className={`app-device-card__favorite${isFavorite ? ' is-on' : ''}`}
            title={isFavorite ? '取消收藏' : '收藏设备'}
            aria-label={isFavorite ? '取消收藏' : '收藏设备'}
            onClick={() => onToggleFavorite?.(device)}
          >
            {isFavorite ? <IconStarFilled size={14} /> : <IconStar size={14} />}
          </button>
          <Tag size="sm" bordered colors={badge.tone}>
            {badge.label}
          </Tag>
        </div>
      </header>

      <div className="app-device-card__cover">
        {showImage ? (
          <img src={device.file_path!} alt={device.name} loading="lazy" onError={() => setImgError(true)} />
        ) : (
          <div className="app-device-card__cover-fallback">{device.brand || device.platform}</div>
        )}
      </div>

      <dl className="app-device-card__specs">
        <div>
          <dt>品牌</dt>
          <dd>{device.brand || '—'}</dd>
        </div>
        <div>
          <dt>系统</dt>
          <dd>{getDeviceSystemLabel(device)}</dd>
        </div>
        <div className="is-wide">
          <dt>分辨率</dt>
          <dd>{resolution}</dd>
        </div>
      </dl>

      <footer className="app-device-card__footer">
        <Button size="sm" colors="primary" className="app-device-card__action-btn" disabled={!canUse} onClick={() => onUse?.(device)}>
          云真机
        </Button>
        <Button size="sm" variant="bordered" colors="secondary" className="app-device-card__action-btn" onClick={() => onRefresh?.(device)}>
          刷新
        </Button>
        <Button size="sm" variant="bordered" colors="warning" className="app-device-card__action-btn" onClick={() => onEdit?.(device)}>
          编辑
        </Button>
      </footer>
    </article>
  )
}
