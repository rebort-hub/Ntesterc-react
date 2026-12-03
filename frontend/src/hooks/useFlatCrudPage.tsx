import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildPageParams, normalizePageResult } from '@/utils/core/pagination'
import { buildRowActions as renderRowActions, type RowAction } from '@/utils/framework/tableHelpers'
import useTableColumnSettings from '@/hooks/useTableColumnSettings'

interface FormatRangeQuery {
  created_time?: unknown
  [key: string]: unknown
}

function formatRange(query: FormatRangeQuery): FormatRangeQuery {
  const next = { ...query }
  const range = next.created_time
  if (Array.isArray(range) && range.length === 2) {
    next.created_time = range.map((item) => {
      if (item && typeof item === 'object' && 'format' in item && typeof (item as { format: (v: string) => string }).format === 'function') {
        return (item as { format: (v: string) => string }).format('YYYY-MM-DD HH:mm:ss')
      }
      return item
    })
  }
  return next
}

interface UseFlatCrudPageOptions {
  listApi: (params: any) => Promise<any>
  deleteApi?: (ids: any[]) => Promise<void>
  patchStatusApi?: ((params: { ids: any[]; status: string }) => Promise<void>) | null
  buildColumns: (context: {
    buildRowActions: (row: any, actions?: RowAction[]) => React.ReactNode
    pagination: { current: number; pageSize: number; total: number }
  }) => any[]
  /** 额外依赖，变化时重建表格列（如字典/用户 lookup 加载完成） */
  columnDeps?: unknown[]
  defaultPageSize?: number
  scrollX?: number
  rowKey?: string
  enableBatchPatch?: boolean
  enableCreate?: boolean
  enableColumnSetting?: boolean
}

export function useFlatCrudPage({
  listApi,
  deleteApi,
  patchStatusApi,
  buildColumns,
  columnDeps = [],
  defaultPageSize = 10,
  scrollX = 1400,
  rowKey = 'id',
  enableBatchPatch = true,
  enableCreate = true,
  enableColumnSetting = true,
}: UseFlatCrudPageOptions) {
  const [loading, setLoading] = useState(false)
  const [batchDeleting, setBatchDeleting] = useState(false)
  const [showSearchBar, setShowSearchBar] = useState(true)
  const [searchParams, setSearchParams] = useState<Record<string, any>>({})
  const [tableData, setTableData] = useState<any[]>([])
  const [selectedRowKeys, setSelectedRowKeys] = useState<any[]>([])
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: defaultPageSize,
    total: 0,
  })

  const searchParamsRef = useRef(searchParams)
  const paginationRef = useRef(pagination)
  const listApiRef = useRef(listApi)

  useEffect(() => {
    listApiRef.current = listApi
  }, [listApi])

  useEffect(() => {
    searchParamsRef.current = searchParams
  }, [searchParams])

  useEffect(() => {
    paginationRef.current = pagination
  }, [pagination])

  const loadData = useCallback(
    async (options: { query?: any; page?: number; pageSize?: number } = {}) => {
      const query = options.query ?? searchParamsRef.current
      const page = options.page ?? paginationRef.current.current
      const pageSize = options.pageSize ?? paginationRef.current.pageSize

      setLoading(true)
      try {
        const res = await listApiRef.current({
          ...formatRange(query),
          ...buildPageParams(page, pageSize),
        })
        const pageResult = normalizePageResult(res, { page, pageSize })
        setTableData(pageResult.items)
        setPagination({
          current: pageResult.page_no,
          pageSize: pageResult.page_size,
          total: pageResult.total,
        })
      } catch {
        // 错误提示由 request 拦截器统一处理
      } finally {
        setLoading(false)
      }
    },
    [],
  )

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSearch = (values: Record<string, any>) => {
    setSearchParams(values)
    searchParamsRef.current = values
    setPagination((prev) => ({ ...prev, current: 1 }))
    loadData({ query: values, page: 1 })
  }

  const handleResetSearch = () => {
    setSearchParams({})
    searchParamsRef.current = {}
    setPagination((prev) => ({ ...prev, current: 1 }))
    loadData({ query: {}, page: 1 })
  }

  const handlePageChange = ({ current, pageSize }: { current: number; pageSize: number }) => {
    setPagination((prev) => ({ ...prev, current, pageSize }))
    loadData({ page: current, pageSize })
  }

  const handleBatchDelete = () => {
    if (!deleteApi) return
    if (!selectedRowKeys.length) {
      toast.warning('请先选择要删除的数据')
      return
    }
    confirm({
      title: '批量删除',
      content: `确定删除选中的 ${selectedRowKeys.length} 条数据吗？`,
      okType: 'danger',
      onOk: async () => {
        setBatchDeleting(true)
        try {
          await deleteApi(selectedRowKeys)
          toast.success('删除成功')
          setSelectedRowKeys([])
          await loadData()
        } finally {
          setBatchDeleting(false)
        }
      },
    })
  }

  const handleBatchPatch = (status: string) => {
    if (!patchStatusApi) return
    if (!selectedRowKeys.length) {
      toast.warning('请先选择要操作的数据')
      return
    }
    confirm({
      title: '警告',
      content: `确认${status === '0' ? '启用' : '停用'}选中数据?`,
      onOk: async () => {
        await patchStatusApi({ ids: selectedRowKeys, status })
        toast.success('操作成功')
        await loadData()
      },
    })
  }

  const buildRowActions = (row: any, actions: RowAction[] = []) => renderRowActions(row, actions)

  const allColumns = useMemo(
    () => buildColumns({ buildRowActions, pagination }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- buildColumns 由页面稳定提供，额外依赖通过 columnDeps 传入
    [pagination, ...columnDeps],
  )

  const { columnChecks, setColumnChecks, visibleColumns } = useTableColumnSettings(allColumns, enableColumnSetting)

  const batchMoreActions =
    enableBatchPatch && patchStatusApi
      ? [
          { key: 'enable', label: '批量启用', onClick: () => handleBatchPatch('0') },
          { key: 'disable', label: '批量停用', onClick: () => handleBatchPatch('1') },
        ]
      : []

  return {
    loading,
    batchDeleting,
    showSearchBar,
    setShowSearchBar,
    tableData,
    selectedRowKeys,
    setSelectedRowKeys,
    columns: visibleColumns,
    columnChecks,
    setColumnChecks,
    enableColumnSetting,
    pagination,
    batchMoreActions,
    batchMoreMenu: null,
    loadData,
    handleSearch,
    handleResetSearch,
    handleBatchDelete,
    handlePageChange,
    scrollX,
    rowKey,
    enableCreate,
  }
}

export default useFlatCrudPage
