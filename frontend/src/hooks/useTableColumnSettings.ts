import { useEffect, useMemo, useState } from 'react'
import type { DataColumn } from '@/components/core/tables/AppTable'

export interface TableColumnCheck {
  key: string
  title: string
  checked: boolean
}

function getColumnKey(column: DataColumn) {
  return String(column.key || column.dataIndex || '')
}

function getColumnTitle(title: DataColumn['title']) {
  if (typeof title === 'string' || typeof title === 'number') return String(title)
  return '列'
}

export function isConfigurableTableColumn(column: DataColumn) {
  if (column.columnSetting === false) return false
  const key = getColumnKey(column)
  return !!key
}

export function createTableColumnChecks(columns: DataColumn[]): TableColumnCheck[] {
  return columns
    .filter(isConfigurableTableColumn)
    .map((column) => ({
      key: getColumnKey(column),
      title: getColumnTitle(column.title),
      checked: true,
    }))
}

export function syncTableColumnChecks(prev: TableColumnCheck[], columns: DataColumn[]): TableColumnCheck[] {
  const nextChecks = createTableColumnChecks(columns)
  if (!prev.length) return nextChecks

  const titleMap = new Map(nextChecks.map((item) => [item.key, item.title]))
  const ordered: TableColumnCheck[] = []

  prev.forEach((item) => {
    if (!titleMap.has(item.key)) return
    ordered.push({ ...item, title: titleMap.get(item.key) ?? item.title })
  })

  nextChecks.forEach((item) => {
    if (!ordered.some((check) => check.key === item.key)) ordered.push(item)
  })

  return ordered.length ? ordered : nextChecks
}

export function applyTableColumnChecks(columns: DataColumn[], checks: TableColumnCheck[]) {
  const configurableMap = new Map(
    columns.filter(isConfigurableTableColumn).map((column) => [getColumnKey(column), column]),
  )
  const orderedMiddle = checks
    .filter((item) => item.checked && configurableMap.has(item.key))
    .map((item) => configurableMap.get(item.key)!)

  const prefix: DataColumn[] = []
  const suffix: DataColumn[] = []

  columns.forEach((column) => {
    if (isConfigurableTableColumn(column)) return
    const key = getColumnKey(column)
    if (column.fixed === 'right' || key === 'operation') {
      suffix.push(column)
    } else {
      prefix.push(column)
    }
  })

  return [...prefix, ...orderedMiddle, ...suffix]
}

export function useTableColumnSettings(columns: DataColumn[], enabled = true) {
  const [columnChecks, setColumnChecks] = useState<TableColumnCheck[]>([])

  useEffect(() => {
    if (!enabled) return
    setColumnChecks((prev) => syncTableColumnChecks(prev, columns))
  }, [columns, enabled])

  const visibleColumns = useMemo(() => {
    if (!enabled || !columnChecks.length) return columns
    return applyTableColumnChecks(columns, columnChecks)
  }, [columns, columnChecks, enabled])

  return {
    columnChecks,
    setColumnChecks,
    visibleColumns,
    enableColumnSetting: enabled,
  }
}

export default useTableColumnSettings
