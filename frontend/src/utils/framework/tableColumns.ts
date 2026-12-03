interface TableColumn {
  type?: string
  [key: string]: any
}

/** 过滤 antd Table 无效的 selection 列（勾选由 rowSelection 提供，勿在 columns 里重复定义） */
export function normalizeTableColumns(columns: TableColumn[] = []): TableColumn[] {
  return columns.filter((column) => column?.type !== 'selection')
}

export default normalizeTableColumns
