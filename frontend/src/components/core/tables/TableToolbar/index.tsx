import type { ReactNode } from 'react'
import { IconRefresh, IconSearch, IconSettings } from '@tabler/icons-react'
import { Popover } from '@ntestercui/Popover'
import ToolTip from '@ntestercui/Tooltip'
import { cn } from '@/lib/utils'
import type { TableColumnCheck } from '@/hooks/useTableColumnSettings'
import TableColumnSetting from './TableColumnSetting'
import '@/styles/core/table-toolbar.css'

interface TableToolbarProps {
  loading?: boolean
  showSearchBar?: boolean
  onToggleSearch?: () => void
  onRefresh?: () => void
  columnChecks?: TableColumnCheck[]
  onColumnChecksChange?: (checks: TableColumnCheck[]) => void
  enableColumnSetting?: boolean
  className?: string
}

type ToolbarTone = 'primary' | 'secondary' | 'warning'

function TableToolbarButton({
  active,
  label,
  tone = 'primary',
  onClick,
  disabled,
  children,
}: {
  active?: boolean
  label: string
  tone?: ToolbarTone
  onClick?: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <ToolTip
      trigger={
        <span className="inline-flex">
          <button
            type="button"
            className={cn('table-toolbar__btn', `table-toolbar__btn--${tone}`, active && 'is-active')}
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
          >
            {children}
          </button>
        </span>
      }
    >
      {label}
    </ToolTip>
  )
}

function TableToolbar({
  loading,
  showSearchBar,
  onToggleSearch,
  onRefresh,
  columnChecks = [],
  onColumnChecksChange,
  enableColumnSetting = true,
  className,
}: TableToolbarProps) {
  return (
    <div className={cn('table-toolbar', className)}>
      {onRefresh ? (
        <TableToolbarButton tone="secondary" label="刷新" disabled={loading} onClick={onRefresh}>
          <IconRefresh size={18} className={cn({ 'animate-spin': loading })} />
        </TableToolbarButton>
      ) : null}

      {onToggleSearch ? (
        <TableToolbarButton tone="primary" label={showSearchBar ? '隐藏搜索' : '显示搜索'} active={showSearchBar} onClick={onToggleSearch}>
          <IconSearch size={18} />
        </TableToolbarButton>
      ) : null}

      {enableColumnSetting && onColumnChecksChange ? (
        <ToolTip
          trigger={
            <span className="inline-flex">
              <Popover
                side="bottom"
                align="end"
                trigger={
                  <button type="button" className="table-toolbar__btn table-toolbar__btn--warning" aria-label="列设置">
                    <IconSettings size={18} />
                  </button>
                }
              >
                <TableColumnSetting columns={columnChecks} onChange={onColumnChecksChange} />
              </Popover>
            </span>
          }
        >
          列设置
        </ToolTip>
      ) : null}
    </div>
  )
}

export default TableToolbar
