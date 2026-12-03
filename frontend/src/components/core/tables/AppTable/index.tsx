import { useMemo } from 'react'
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@ntestercui/Table'
import { Checkbox } from '@ntestercui/Checkbox'
import Empty from '@ntestercui/Empty'
import { cn } from '@/lib/utils'
import { LoadingOverlay } from '@/components/common/LoadingSpinner'
import TablePagination from '@/components/core/tables/TablePagination'
import { PAGE_SIZE_OPTIONS } from '@/constants/pagination'
import '@/styles/core/table.css'

export interface DataColumn<T = any> {
  title: React.ReactNode
  dataIndex?: string
  key?: string
  width?: number | string
  align?: 'left' | 'center' | 'right'
  ellipsis?: boolean
  fixed?: 'left' | 'right'
  className?: string
  /** 是否出现在列设置面板，默认 true */
  columnSetting?: boolean
  render?: (value: any, row: T, index: number) => React.ReactNode
}

interface AppTableProps<T = any> {
  rowKey?: string
  className?: string
  loading?: boolean
  columns?: DataColumn<T>[]
  dataSource?: T[]
  scroll?: { x?: number | string; y?: number | string }
  selectedRowKeys?: any[]
  onSelectedRowKeysChange?: (keys: any[]) => void
  pagination?: false | { current: number; pageSize: number; total: number }
  /** When false, hides pager even if pagination object is passed */
  showPagination?: boolean
  onPageChange?: (params: { current: number; pageSize: number }) => void
  pageSizeOptions?: number[]
  showQuickJumper?: boolean
  hideOnSinglePage?: boolean
  simplePagination?: boolean
  expandable?: {
    expandedRowKeys?: any[]
    onExpandedRowsChange?: (keys: any[]) => void
    childrenColumnName?: string
  }
  /** 是否斑马纹，默认开启 */
  striped?: boolean
  getRowClassName?: (row: T, index: number) => string | undefined
  onRowClick?: (row: T, index: number) => void
}

function getRowKey(row: any, rowKey: string, index: number) {
  return row?.[rowKey] ?? index
}

function collectFlatKeys(rows: any[], rowKey: string, childrenKey: string, acc: any[] = []) {
  rows.forEach((row, index) => {
    acc.push(getRowKey(row, rowKey, index))
    if (row?.[childrenKey]?.length) collectFlatKeys(row[childrenKey], rowKey, childrenKey, acc)
  })
  return acc
}

function toCssSize(value?: number | string) {
  if (value == null) return undefined
  return typeof value === 'number' ? `${value}px` : value
}

function resolveEllipsisTitle(content: React.ReactNode) {
  if (typeof content === 'string' || typeof content === 'number') return String(content)
  return undefined
}

function AppTable<T = any>({
  rowKey = 'id',
  className,
  loading,
  columns = [],
  dataSource = [],
  scroll,
  selectedRowKeys,
  onSelectedRowKeysChange,
  pagination,
  showPagination = true,
  onPageChange,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  showQuickJumper = true,
  hideOnSinglePage = false,
  simplePagination = false,
  expandable,
  striped = true,
  getRowClassName,
  onRowClick,
}: AppTableProps<T>) {
  const pager = showPagination !== false && pagination && typeof pagination === 'object' ? pagination : null
  const childrenKey = expandable?.childrenColumnName || 'children'
  const expandedSet = new Set((expandable?.expandedRowKeys || []).map(String))
  const selectable = Array.isArray(selectedRowKeys) && !!onSelectedRowKeysChange
  const allKeys = collectFlatKeys(dataSource, rowKey, childrenKey)
  const allSelected = selectable && allKeys.length > 0 && allKeys.every((key) => selectedRowKeys!.includes(key))

  const tableMinWidth = useMemo(() => {
    if (scroll?.x != null) return scroll.x
    const sum = columns.reduce((acc, col) => {
      if (typeof col.width === 'number') return acc + col.width
      if (typeof col.width === 'string' && /^\d+$/.test(col.width)) return acc + Number(col.width)
      return acc + 120
    }, selectable ? 48 : 0)
    return sum > 0 ? sum : undefined
  }, [columns, scroll?.x, selectable])

  const tableMaxHeight = scroll?.y ?? '32rem'

  const isOpColumn = (col: DataColumn<T>) =>
    col.key === 'operation' || col.className?.includes('system-table-op-cell') || col.className?.includes('app-table-op-cell')

  const resolveColAlign = (col: DataColumn<T>) => {
    if (col.align) return col.align
    if (isOpColumn(col)) return 'center'
    return undefined
  }

  const resolveColClassName = (col: DataColumn<T>) =>
    cn(col.className, isOpColumn(col) && 'app-table-op-cell')

  const toggleAll = (checked: boolean) => {
    if (!onSelectedRowKeysChange) return
    onSelectedRowKeysChange(checked ? allKeys : [])
  }

  const toggleOne = (key: any, checked: boolean) => {
    if (!onSelectedRowKeysChange || !selectedRowKeys) return
    onSelectedRowKeysChange(checked ? [...selectedRowKeys, key] : selectedRowKeys.filter((item) => item !== key))
  }

  const toggleExpand = (key: any) => {
    if (!expandable?.onExpandedRowsChange) return
    const keys = expandable.expandedRowKeys || []
    const exists = keys.some((item) => String(item) === String(key))
    expandable.onExpandedRowsChange(exists ? keys.filter((item) => String(item) !== String(key)) : [...keys, key])
  }

  const renderCellContent = (col: DataColumn<T>, content: React.ReactNode, depth: number, hasChildren: boolean, isExpanded: boolean, key: any, isFirst: boolean) => {
    if (isFirst && expandable) {
      return (
        <div className="flex min-w-0 items-center gap-1" style={{ paddingLeft: depth * 16 }}>
          {hasChildren ? (
            <button type="button" className="text-description size-4 shrink-0" onClick={() => toggleExpand(key)}>
              {isExpanded ? '▾' : '▸'}
            </button>
          ) : (
            <span className="inline-flex size-4 shrink-0" />
          )}
          <span className={cn('min-w-0', col.ellipsis !== false && 'app-table__cell-inner')}>{content}</span>
        </div>
      )
    }

    if (col.ellipsis && (typeof content === 'string' || typeof content === 'number' || content == null)) {
      return <span className="app-table__cell-inner">{content ?? ''}</span>
    }

    if (col.ellipsis) {
      return <div className="app-table__cell-inner">{content}</div>
    }

    return content
  }

  const renderRows = (rows: any[], depth = 0): React.ReactNode[] => {
    const nodes: React.ReactNode[] = []
    rows.forEach((row, index) => {
      const key = getRowKey(row, rowKey, index)
      const children = row?.[childrenKey]
      const hasChildren = Array.isArray(children) && children.length > 0
      const isExpanded = expandedSet.has(String(key))

      nodes.push(
        <TableRow
          key={String(key)}
          className={getRowClassName?.(row, index)}
          onClick={onRowClick ? () => onRowClick(row, index) : undefined}
          style={onRowClick ? { cursor: 'pointer' } : undefined}
        >
          {selectable ? (
            <TableCell className="w-12" style={{ width: 48, minWidth: 48, maxWidth: 48 }}>
              <Checkbox checked={selectedRowKeys!.includes(key)} onCheckedChange={(v) => toggleOne(key, !!v)} />
            </TableCell>
          ) : null}
          {columns.map((col, colIdx) => {
            const raw = col.dataIndex ? row[col.dataIndex] : undefined
            const content = col.render ? col.render(raw, row, index) : raw
            const isFirst = colIdx === 0
            const width = toCssSize(col.width)
            const shouldEllipsis = col.ellipsis === true || (col.ellipsis !== false && !!col.width)
            const align = resolveColAlign(col)

            return (
              <TableCell
                key={String(col.key || col.dataIndex || colIdx)}
                style={{
                  width,
                  minWidth: width,
                  maxWidth: shouldEllipsis ? width : undefined,
                  textAlign: align,
                }}
                className={cn(resolveColClassName(col), shouldEllipsis && 'app-table__cell--ellipsis')}
                title={shouldEllipsis ? resolveEllipsisTitle(content) : undefined}
              >
                {renderCellContent(col, content, depth, hasChildren, isExpanded, key, isFirst)}
              </TableCell>
            )
          })}
        </TableRow>,
      )

      if (hasChildren && isExpanded) {
        nodes.push(...renderRows(children, depth + 1))
      }
    })
    return nodes
  }

  return (
    <div className={cn('app-table relative', striped && 'app-table--zebra', className)}>
      {loading ? <LoadingOverlay /> : null}

      <Table fixedHeader minWidth={tableMinWidth} maxHeight={tableMaxHeight}>
        <TableHeader>
          <tr>
            {selectable ? (
              <TableHeaderCell className="w-12" style={{ width: 48, minWidth: 48, textAlign: 'center' }}>
                <Checkbox checked={allSelected} onCheckedChange={(v) => toggleAll(!!v)} />
              </TableHeaderCell>
            ) : null}
            {columns.map((col, idx) => {
              const width = toCssSize(col.width)
              const align = resolveColAlign(col)
              return (
                <TableHeaderCell
                  key={String(col.key || col.dataIndex || idx)}
                  style={{ width, minWidth: width, textAlign: align }}
                  className={resolveColClassName(col)}
                  title={typeof col.title === 'string' ? col.title : undefined}
                >
                  {col.title}
                </TableHeaderCell>
              )
            })}
          </tr>
        </TableHeader>
        <TableBody striped={striped}>
          {dataSource.length ? (
            renderRows(dataSource)
          ) : (
            <TableRow>
              <TableCell colSpan={columns.length + (selectable ? 1 : 0)}>
                <div className="app-table__empty">
                  <Empty description="暂无数据" />
                </div>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      {pager && onPageChange ? (
        <TablePagination
          current={pager.current}
          pageSize={pager.pageSize}
          total={pager.total}
          onChange={onPageChange}
          pageSizeOptions={pageSizeOptions}
          showQuickJumper={showQuickJumper}
          hideOnSinglePage={hideOnSinglePage}
          simple={simplePagination}
        />
      ) : null}
    </div>
  )
}

export default AppTable
