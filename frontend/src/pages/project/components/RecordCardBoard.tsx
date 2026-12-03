import { useEffect, useRef, useState } from 'react'
import { IconDots } from '@tabler/icons-react'
import { buildPageParams, normalizePageResult } from '@/utils/core/pagination'
import TablePagination from '@/components/core/tables/TablePagination'
import { cn } from '@/lib/utils'
import './record-card-board.css'

export type RecordStatusOption = {
  value: string
  label: string
  tone: 'blue' | 'orange' | 'amber' | 'violet' | 'green' | 'red'
  icon: React.ComponentType<{ size?: number; className?: string }>
}

export type RecordCardItem = {
  id: string | number
  code?: string
  title: string
  tags?: React.ReactNode
  meta?: React.ReactNode
  time?: string
}

type Props = {
  listApi: (params: Record<string, unknown>) => Promise<unknown>
  countQuery?: Record<string, unknown>
  statusField: string
  statuses: RecordStatusOption[]
  activeStatus?: string
  /** 左侧状态导航筛选列表；顶部统计卡不走这个回调 */
  onStatusChange: (status: string) => void
  /** 不传则顶部统计卡只展示数量，不改列表查询 */
  onMetricClick?: (status: string) => void
  items: RecordCardItem[]
  loading?: boolean
  pagination?: { current: number; pageSize: number; total: number }
  onPageChange?: (params: { current: number; pageSize: number }) => void
  selectedKeys?: Array<string | number>
  onSelectedKeysChange?: (keys: Array<string | number>) => void
  onOpen?: (id: string | number) => void
  onEdit?: (id: string | number) => void
  onDelete?: (id: string | number) => void
  emptyText?: string
  allLabel?: string
}

function compactQuery(query: Record<string, unknown> | undefined) {
  const next: Record<string, unknown> = {}
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value === '' || value == null) return
    next[key] = value
  })
  return next
}

async function fetchTotal(listApi: Props['listApi'], query: Record<string, unknown>) {
  const res = await listApi({ ...query, ...buildPageParams(1, 1) })
  return normalizePageResult(res, { page: 1, pageSize: 1 }).total
}

export function shortCardTime(value?: string | null) {
  if (!value) return ''
  const matched = String(value).match(/\d{4}-(\d{2}-\d{2})[ T](\d{2}:\d{2})/)
  if (matched) return `${matched[1]} ${matched[2]}`
  return String(value)
}

export default function RecordCardBoard({
  listApi,
  countQuery,
  statusField,
  statuses,
  activeStatus = '',
  onStatusChange,
  onMetricClick,
  items,
  loading,
  pagination,
  onPageChange,
  selectedKeys = [],
  onSelectedKeysChange,
  onOpen,
  onEdit,
  onDelete,
  emptyText = '暂无数据',
  allLabel = '全部',
}: Props) {
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [countsLoading, setCountsLoading] = useState(true)
  const statusesRef = useRef(statuses)
  statusesRef.current = statuses
  const queryKey = JSON.stringify(compactQuery(countQuery))
  const statusKey = statuses.map((item) => item.value).join('|')

  useEffect(() => {
    let alive = true
    const currentStatuses = statusesRef.current
    const base = JSON.parse(queryKey) as Record<string, unknown>
    setCountsLoading(true)
    Promise.all([
      fetchTotal(listApi, base),
      ...currentStatuses.map((item) => fetchTotal(listApi, { ...base, [statusField]: item.value })),
    ])
      .then(([total, ...statusTotals]) => {
        if (!alive) return
        const next: Record<string, number> = { all: total }
        currentStatuses.forEach((item, index) => {
          next[item.value] = statusTotals[index] ?? 0
        })
        setCounts(next)
      })
      .catch(() => {
        if (alive) setCounts({})
      })
      .finally(() => {
        if (alive) setCountsLoading(false)
      })
    return () => {
      alive = false
    }
  }, [listApi, queryKey, statusField, statusKey])

  const metrics = [
    { key: '', label: allLabel, count: counts.all, tone: 'blue' as const, icon: statuses[0]?.icon },
    ...statuses.map((item) => ({
      key: item.value,
      label: item.label,
      count: counts[item.value],
      tone: item.tone,
      icon: item.icon,
    })),
  ]

  function toggleKey(id: string | number, checked: boolean) {
    if (!onSelectedKeysChange) return
    if (checked) onSelectedKeysChange([...selectedKeys, id])
    else onSelectedKeysChange(selectedKeys.filter((key) => key !== id))
  }

  return (
    <div className="record-board">
      <div className="record-board__metrics">
        {metrics.map((metric) => {
          const Icon = metric.icon
          const active = (activeStatus || '') === metric.key
          return (
            <button
              key={metric.key || 'all'}
              type="button"
              className={cn('record-stat-card', `tone-${metric.tone}`, active && 'is-active')}
              onClick={() => (onMetricClick ?? onStatusChange)(metric.key)}
            >
              <div className="record-stat-card__head">
                {Icon ? (
                  <span className="record-stat-card__icon">
                    <Icon size={16} />
                  </span>
                ) : null}
                <span className="record-stat-card__label">{metric.label}</span>
              </div>
              <div className={cn('record-stat-card__value', metric.key === '' && 'is-primary')}>
                {countsLoading ? '—' : (metric.count ?? 0)}
              </div>
            </button>
          )
        })}
      </div>

      <div className="record-board__body">
        <aside className="record-board__aside">
          {metrics.map((metric) => {
            const active = (activeStatus || '') === metric.key
            return (
              <button
                key={metric.key || 'all'}
                type="button"
                className={cn('record-board__nav', active && 'is-active')}
                onClick={() => onStatusChange(metric.key)}
              >
                <span>{metric.label}</span>
                <span className="record-board__nav-count">{countsLoading ? '—' : (metric.count ?? 0)}</span>
              </button>
            )
          })}
        </aside>

        <div className={cn('record-board__grid', loading && 'is-loading')}>
          {items.length ? (
            items.map((item) => (
              <article key={item.id} className="record-card" onClick={() => onOpen?.(item.id)}>
                <header className="record-card__top">
                  <label className="record-card__check" onClick={(event) => event.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedKeys.includes(item.id)}
                      onChange={(event) => toggleKey(item.id, event.target.checked)}
                    />
                    <span className="record-card__code">{item.code || `#${item.id}`}</span>
                  </label>
                  <span className="record-card__ops" onClick={(event) => event.stopPropagation()}>
                    <button type="button" onClick={() => onEdit?.(item.id)}>
                      编辑
                    </button>
                    <button type="button" className="is-danger" onClick={() => onDelete?.(item.id)}>
                      删除
                    </button>
                    <IconDots size={16} className="record-card__more" />
                  </span>
                </header>
                <h3 className="record-card__title">{item.title || '-'}</h3>
                {item.tags ? <div className="record-card__tags">{item.tags}</div> : null}
                <footer className="record-card__foot">
                  <div className="record-card__meta">{item.meta}</div>
                  {item.time ? <time>{item.time}</time> : null}
                </footer>
              </article>
            ))
          ) : (
            <div className="record-board__empty">{loading ? '加载中…' : emptyText}</div>
          )}
        </div>
      </div>

      {pagination && onPageChange ? (
        <TablePagination
          current={pagination.current}
          pageSize={pagination.pageSize}
          total={pagination.total}
          onChange={onPageChange}
          pageSizeOptions={[12, 24, 48]}
        />
      ) : null}
    </div>
  )
}
