import { Avatar } from '@ntestercui/Avatar'
import { cn } from '@/lib/utils'
import { resolveUserAvatar } from '@/utils/modules/system/userAvatar'

export interface DashboardRankItem {
  name: string
  value: number
  avatar?: string | null
}

interface DashboardRankListProps {
  items: DashboardRankItem[]
  maxItems?: number
  showAvatar?: boolean
  emptyText?: string
  className?: string
}

function formatValue(value: number) {
  return value.toLocaleString('zh-CN')
}

function DashboardRankList({
  items,
  maxItems = 10,
  showAvatar = false,
  emptyText = '暂无数据',
  className,
}: DashboardRankListProps) {
  const visible = items.slice(0, maxItems)
  const max = Math.max(...visible.map((i) => i.value), 1)

  if (!visible.length) {
    return <div className="dashboard-rank-list__empty">{emptyText}</div>
  }

  return (
    <ul className={cn('dashboard-rank-list', className)}>
      {visible.map((item, index) => {
        const rank = index + 1
        const pct = Math.max(6, (item.value / max) * 100)
        return (
          <li key={`${item.name}-${rank}`} className="dashboard-rank-list__item">
            <span
              className={cn(
                'dashboard-rank-list__badge',
                rank <= 3 ? 'dashboard-rank-list__badge--top' : 'dashboard-rank-list__badge--normal',
              )}
            >
              {rank}
            </span>
            {showAvatar ? (
              <Avatar
                size="sm"
                className="dashboard-rank-list__avatar"
                src={resolveUserAvatar(item.avatar || undefined)}
                fallback={item.name.slice(0, 1)}
              />
            ) : null}
            <div className="dashboard-rank-list__main">
              <div className="dashboard-rank-list__row">
                <span className="dashboard-rank-list__name" title={item.name}>
                  {item.name}
                </span>
                <span className="dashboard-rank-list__value">{formatValue(item.value)}</span>
              </div>
              <div className="dashboard-rank-list__track">
                <div className="dashboard-rank-list__fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export default DashboardRankList
