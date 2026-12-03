import {
  IconAlertTriangle,
  IconBug,
  IconCircleCheck,
  IconDownload,
  IconFileText,
  IconHammer,
  IconPlus,
  IconRefresh,
  IconSettings,
  IconShieldExclamation,
  IconUpload,
} from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import type { DefectStatMetric, DefectStats } from '@/api/project'
import { cn } from '@/lib/utils'

type Props = {
  stats?: DefectStats | null
  loading?: boolean
  activeKey?: string | null
  onMetricClick?: (metric: DefectStatMetric) => void
  onCreate?: () => void
  onImport?: () => void
  onSettings?: () => void
  onExport?: () => void
  onRefresh?: () => void
}

const METRIC_META: Record<
  string,
  { icon: React.ComponentType<{ size?: number; className?: string }>; tone: string }
> = {
  total: { icon: IconFileText, tone: 'tone-blue' },
  pending: { icon: IconShieldExclamation, tone: 'tone-orange' },
  in_progress: { icon: IconHammer, tone: 'tone-amber' },
  pending_verify: { icon: IconBug, tone: 'tone-violet' },
  closed: { icon: IconCircleCheck, tone: 'tone-green' },
  reopened: { icon: IconAlertTriangle, tone: 'tone-red' },
}

function DeltaText({ delta }: { delta: number }) {
  if (delta > 0) {
    return (
      <span className="defect-stat-delta is-up">
        较昨日 ↑ {delta}
      </span>
    )
  }
  if (delta < 0) {
    return (
      <span className="defect-stat-delta is-down">
        较昨日 ↓ {Math.abs(delta)}
      </span>
    )
  }
  return <span className="defect-stat-delta is-flat">较昨日 — 0</span>
}

export default function DefectStatsBar({
  stats,
  loading,
  activeKey,
  onMetricClick,
  onCreate,
  onImport,
  onSettings,
  onExport,
  onRefresh,
}: Props) {
  const metrics = stats
    ? [stats.total, stats.pending, stats.in_progress, stats.pending_verify, stats.closed, stats.reopened]
    : []

  return (
    <div className="defect-stats-bar">
      <div className="defect-stats-metrics">
        {metrics.map((metric) => {
          const meta = METRIC_META[metric.key] || METRIC_META.total
          const Icon = meta.icon
          return (
            <button
              key={metric.key}
              type="button"
              className={cn('defect-stat-card', meta.tone, activeKey === metric.key && 'is-active')}
              disabled={loading}
              onClick={() => onMetricClick?.(metric)}
            >
              <div className="defect-stat-card__head">
                <span className="defect-stat-card__icon">
                  <Icon size={16} />
                </span>
                <span className="defect-stat-card__label">{metric.label}</span>
              </div>
              <div className={cn('defect-stat-card__value', metric.key === 'total' && 'is-primary')}>
                {loading ? '—' : metric.count}
              </div>
              <DeltaText delta={metric.delta} />
            </button>
          )
        })}
        {!metrics.length
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="defect-stat-card is-skeleton" />
            ))
          : null}
      </div>

      <div className="defect-stats-actions">
        <div className="defect-stats-actions__title">快捷操作</div>
        <div className="defect-stats-actions__btns">
          <Button size="sm" variant="light" colors="neutral" onClick={onCreate}>
            <IconPlus size={15} />
            新建缺陷
          </Button>
          <Button size="sm" variant="light" colors="neutral" onClick={onImport}>
            <IconUpload size={15} />
            批量导入
          </Button>
          <Button size="sm" variant="light" colors="neutral" onClick={onSettings}>
            <IconSettings size={15} />
            缺陷设置
          </Button>
          <Button size="sm" variant="light" colors="neutral" onClick={onExport}>
            <IconDownload size={15} />
            导出报表
          </Button>
          <Button size="sm" variant="light" colors="neutral" className="!px-2" onClick={onRefresh} disabled={loading}>
            <IconRefresh size={15} />
          </Button>
        </div>
      </div>
    </div>
  )
}
