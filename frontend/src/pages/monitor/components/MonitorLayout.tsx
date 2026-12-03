import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function MonitorDashboard({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('monitor-dashboard', className)}>{children}</div>
}

export function MonitorHeader({
  title,
  description,
  actions,
}: {
  title: string
  description: string
  actions?: ReactNode
}) {
  return (
    <header className="monitor-dashboard__header">
      <div>
        <h1 className="monitor-dashboard__title">{title}</h1>
        <p className="monitor-dashboard__desc">{description}</p>
      </div>
      {actions ? <div className="monitor-dashboard__actions">{actions}</div> : null}
    </header>
  )
}

type KpiTone = 'primary' | 'secondary' | 'warning' | 'danger' | 'purple' | 'cyan'

export function MonitorKpi({
  icon,
  label,
  value,
  sub,
  tone = 'primary',
  valueClassName,
}: {
  icon: ReactNode
  label: string
  value: ReactNode
  sub?: ReactNode
  tone?: KpiTone
  valueClassName?: string
}) {
  return (
    <div className="monitor-kpi">
      <div className="monitor-kpi__head">
        <div className={cn('monitor-kpi__icon', `monitor-kpi__icon--${tone}`)}>{icon}</div>
      </div>
      <div className="monitor-kpi__label">{label}</div>
      <div className={cn('monitor-kpi__value', valueClassName)}>{value}</div>
      {sub ? <div className="monitor-kpi__sub">{sub}</div> : null}
    </div>
  )
}

type MonitorCardTone = 'primary' | 'secondary' | 'warning' | 'danger' | 'purple' | 'cyan'

export function MonitorCard({
  title,
  icon,
  tone = 'primary',
  headerExtra,
  bodyClassName,
  children,
}: {
  title: string
  icon?: ReactNode
  tone?: MonitorCardTone
  headerExtra?: ReactNode
  bodyClassName?: string
  children: ReactNode
}) {
  return (
    <section className="monitor-card">
      <div className="monitor-card__header">
        <div className={cn('monitor-card__title', `monitor-card__title--${tone}`)}>
          {icon}
          <span>{title}</span>
        </div>
        {headerExtra}
      </div>
      <div className={cn('monitor-card__body', bodyClassName)}>{children}</div>
    </section>
  )
}

export function MonitorInfoItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="monitor-info-item">
      <span className="monitor-info-item__label">{label}</span>
      <span className="monitor-info-item__value">{value}</span>
    </div>
  )
}

export function MonitorStatBox({
  label,
  value,
  valueClassName,
}: {
  label: string
  value: ReactNode
  valueClassName?: string
}) {
  return (
    <div className="monitor-stat-box">
      <div className="monitor-stat-box__label">{label}</div>
      <div className={cn('monitor-stat-box__value', valueClassName)}>{value}</div>
    </div>
  )
}
