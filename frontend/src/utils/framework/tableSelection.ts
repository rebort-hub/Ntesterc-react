interface RowSelectionConfig {
  rowSelection?: any
  selectedRowKeys?: React.Key[]
  onSelectedRowKeysChange?: (keys: React.Key[]) => void
}

/** 统一封装 AppTable 勾选配置 */
export function mergeTableRowSelection({
  rowSelection,
  selectedRowKeys,
  onSelectedRowKeysChange,
}: RowSelectionConfig): any {
  if (rowSelection === false) return undefined
  if (rowSelection) return rowSelection
  if (selectedRowKeys === undefined) return undefined
  return {
    selectedRowKeys,
    onChange: onSelectedRowKeysChange,
  }
}

export default mergeTableRowSelection
