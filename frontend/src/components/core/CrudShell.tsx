import { IconPlus, IconTrash } from '@tabler/icons-react'
import { cn } from '@/lib/utils'
import { ToolbarButton, resolveToolbarButtonAction } from '@/components/core/toolbar'
import TableToolbar from '@/components/core/tables/TableToolbar'
import type { TableColumnCheck } from '@/hooks/useTableColumnSettings'

interface CrudShellProps {
  showSearchBar?: boolean
  onToggleSearch: () => void
  searchBar?: React.ReactNode
  loading?: boolean
  onRefresh?: () => void
  columnChecks?: TableColumnCheck[]
  onColumnChecksChange?: (checks: TableColumnCheck[]) => void
  enableColumnSetting?: boolean
  toolbarLeft?: React.ReactNode
  toolbarExtra?: {
    onAdd?: () => void
    onDelete?: () => void
    deleteDisabled?: boolean
    deleteLoading?: boolean
    middle?: React.ReactNode
  }
  batchMoreActions?: Array<{ key: string; label: string; onClick: () => void }>
  table?: React.ReactNode
  className?: string
}

const BATCH_ACTION_COLORS: Record<string, ReturnType<typeof resolveToolbarButtonAction>> = {
  enable: 'enable',
  disable: 'disable',
}

function CrudShell({
  showSearchBar,
  onToggleSearch,
  searchBar,
  loading,
  onRefresh,
  columnChecks,
  onColumnChecksChange,
  enableColumnSetting = true,
  toolbarLeft,
  toolbarExtra,
  batchMoreActions = [],
  table,
  className,
}: CrudShellProps) {
  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {showSearchBar ? searchBar : null}

      <div className="content-card overflow-hidden !p-0">
        <div className="border-line flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {toolbarLeft ?? (
              <>
                {toolbarExtra?.onAdd ? (
                  <ToolbarButton action="create" onClick={toolbarExtra.onAdd}>
                    <IconPlus size={16} />
                    新增
                  </ToolbarButton>
                ) : null}
                {toolbarExtra?.onDelete ? (
                  <ToolbarButton
                    action="delete"
                    disabled={toolbarExtra.deleteDisabled || toolbarExtra.deleteLoading}
                    onClick={toolbarExtra.onDelete}
                  >
                    <IconTrash size={16} />
                    删除
                  </ToolbarButton>
                ) : null}
              </>
            )}
            {batchMoreActions.map((action) => (
              <ToolbarButton
                key={action.key}
                action={BATCH_ACTION_COLORS[action.key] ?? resolveToolbarButtonAction(action.key)}
                onClick={action.onClick}
              >
                {action.label}
              </ToolbarButton>
            ))}
            {toolbarExtra?.middle}
          </div>

          <TableToolbar
            loading={loading}
            showSearchBar={showSearchBar}
            onToggleSearch={onToggleSearch}
            onRefresh={onRefresh}
            columnChecks={columnChecks}
            onColumnChecksChange={onColumnChecksChange}
            enableColumnSetting={enableColumnSetting}
          />
        </div>
        <div className="p-3">{table}</div>
      </div>
    </div>
  )
}

export default CrudShell
