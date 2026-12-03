import SvgIcon from '@/components/core/base/SvgIcon'
import { cn } from '@/lib/utils'

export type DashboardKpiIconVariant = 'user' | 'agent' | 'chat' | 'token' | 'range-token' | 'range-chat' | 'active-user' | 'active-agent'

interface DashboardKpiCardProps {
  icon: string
  iconVariant?: DashboardKpiIconVariant
  label: string
  value: string
  trend?: number | null
  trendLabel?: string
  compact?: boolean
  className?: string
}

const ICON_VARIANT_CLASS: Record<DashboardKpiIconVariant, string> = {
  user: 'dashboard-kpi-card__icon--user',
  agent: 'dashboard-kpi-card__icon--agent',
  chat: 'dashboard-kpi-card__icon--chat',
  token: 'dashboard-kpi-card__icon--token',
  'range-token': 'dashboard-kpi-card__icon--token',
  'range-chat': 'dashboard-kpi-card__icon--chat',
  'active-user': 'dashboard-kpi-card__icon--user',
  'active-agent': 'dashboard-kpi-card__icon--agent',
}

function formatTrend(trend: number) {
  const sign = trend > 0 ? '+' : ''
  return `${sign}${trend.toFixed(1)}%`
}

function DashboardKpiCard({
  icon,
  iconVariant = 'token',
  label,
  value,
  trend,
  trendLabel = '日环比',
  compact = false,
  className,
}: DashboardKpiCardProps) {
  return (
    <div className={cn('dashboard-kpi-card', compact && 'dashboard-kpi-card--compact', className)}>
      <div className="dashboard-kpi-card__top">
        <div className="dashboard-kpi-card__text">
          <p className="dashboard-kpi-card__label">{label}</p>
          <p className="dashboard-kpi-card__value">{value}</p>
        </div>
        <div className={cn('dashboard-kpi-card__icon', ICON_VARIANT_CLASS[iconVariant])}>
          <SvgIcon icon={icon} size={compact ? 18 : 22} />
        </div>
      </div>
      {typeof trend === 'number' ? (
        <div className="dashboard-kpi-card__footer">
          <span className="dashboard-kpi-card__trend-label">{trendLabel}</span>
          <span className={cn('dashboard-kpi-card__trend', trend >= 0 ? 'is-up' : 'is-down')}>
            {formatTrend(trend)}
            <i className={cn('dashboard-kpi-card__arrow', trend >= 0 ? 'is-up' : 'is-down')} aria-hidden />
          </span>
        </div>
      ) : null}
    </div>
  )
}

export default DashboardKpiCard
