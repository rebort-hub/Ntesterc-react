import { useMemo, useState } from 'react'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { PAGE_SIZE_OPTIONS } from '@/constants/pagination'
import { cn } from '@/lib/utils'
import '@/styles/core/pagination.css'

export interface TablePaginationProps {
  current: number
  pageSize: number
  total: number
  onChange: (params: { current: number; pageSize: number }) => void
  pageSizeOptions?: number[]
  showQuickJumper?: boolean
  hideOnSinglePage?: boolean
  simple?: boolean
  className?: string
}

type PageItem = number | 'ellipsis'

function buildPageItems(current: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  const items: PageItem[] = [1]

  if (current > 4) items.push('ellipsis')

  const start = Math.max(2, current - 1)
  const end = Math.min(totalPages - 1, current + 1)

  for (let page = start; page <= end; page += 1) {
    items.push(page)
  }

  if (current < totalPages - 3) items.push('ellipsis')

  items.push(totalPages)
  return items
}

export default function TablePagination({
  current,
  pageSize,
  total,
  onChange,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  showQuickJumper = true,
  hideOnSinglePage = false,
  simple = false,
  className,
}: TablePaginationProps) {
  const [jumpValue, setJumpValue] = useState('')

  const totalPages = Math.max(1, Math.ceil((total || 0) / (pageSize || 10)))
  const pageItems = useMemo(() => buildPageItems(current, totalPages), [current, totalPages])

  if (hideOnSinglePage && total <= pageSize) {
    return null
  }

  const goToPage = (page: number) => {
    const next = Math.min(Math.max(1, page), totalPages)
    if (next !== current) {
      onChange({ current: next, pageSize })
    }
  }

  const handleJump = () => {
    const page = Number(jumpValue)
    if (!Number.isFinite(page) || page < 1) return
    goToPage(page)
    setJumpValue('')
  }

  return (
    <div className={cn('table-pagination', simple && 'table-pagination--simple', className)}>
      <span className="table-pagination__total">共 {total} 条</span>

      <div className="table-pagination__list">
        <button
          type="button"
          className="table-pagination__jump-btn"
          disabled={current <= 1}
          aria-label="上一页"
          onClick={() => goToPage(current - 1)}
        >
          <IconChevronLeft size={16} />
        </button>

        {simple ? (
          <span className="table-pagination__simple-text">
            {current} / {totalPages}
          </span>
        ) : (
          pageItems.map((item, index) =>
            item === 'ellipsis' ? (
              <span key={`ellipsis-${index}`} className="table-pagination__item is-ellipsis">
                •••
              </span>
            ) : (
              <button
                key={item}
                type="button"
                className={cn('table-pagination__item', item === current && 'is-active')}
                onClick={() => goToPage(item)}
              >
                {item}
              </button>
            ),
          )
        )}

        <button
          type="button"
          className="table-pagination__jump-btn"
          disabled={current >= totalPages}
          aria-label="下一页"
          onClick={() => goToPage(current + 1)}
        >
          <IconChevronRight size={16} />
        </button>

        <div className="table-pagination__options">
          <select
            className="table-pagination__size-changer"
            value={pageSize}
            onChange={(event) => onChange({ current: 1, pageSize: Number(event.target.value) })}
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size} 条/页
              </option>
            ))}
          </select>

          {showQuickJumper ? (
            <label className="table-pagination__quick-jumper">
              跳至
              <input
                className="table-pagination__quick-jumper-input"
                type="number"
                min={1}
                max={totalPages}
                value={jumpValue}
                onChange={(event) => setJumpValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleJump()
                }}
                onBlur={handleJump}
              />
              页
            </label>
          ) : null}
        </div>
      </div>
    </div>
  )
}
