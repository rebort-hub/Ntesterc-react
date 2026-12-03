interface Option {
  value: string
  label: string
}

/** 表格密度 */
export const TABLE_SIZES: Option[] = [
  { value: 'small', label: '紧凑' },
  { value: 'middle', label: '默认' },
  { value: 'large', label: '宽松' },
]

export const DEFAULT_PAGE_SIZES: number[] = [10, 20, 30, 50, 100]

export const DEFAULT_PAGINATION_OPTIONS = {
  pageSizes: DEFAULT_PAGE_SIZES,
  align: 'right',
  showSizeChanger: true,
  showQuickJumper: true,
  showTotal: true,
  hideOnSinglePage: false,
} as const
