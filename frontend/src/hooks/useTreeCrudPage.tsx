import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { collectExpandableKeys } from '@/utils/core/tree'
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

interface UseTreeCrudPageOptions {
  listApi: (params: any) => Promise<any[]>
  deleteApi?: (ids: any[]) => Promise<void>
  patchStatusApi?: (params: { ids: any[]; status: string }) => Promise<void>
  buildColumns: (context: { buildRowActions: (row: any, actions?: RowAction[]) => React.ReactNode }) => any[]
  scrollX?: number
  enableColumnSetting?: boolean
}

export function useTreeCrudPage({
  listApi,
  deleteApi,
  patchStatusApi,
  buildColumns,
  scrollX = 1400,
  enableColumnSetting = true,
}: UseTreeCrudPageOptions) {
  const [loading, setLoading] = useState(false)
  const [batchDeleting, setBatchDeleting] = useState(false)
  const [showSearchBar, setShowSearchBar] = useState(true)
  const [searchParams, setSearchParams] = useState<Record<string, any>>({})
  const [tableData, setTableData] = useState<any[]>([])
  const [fullTree, setFullTree] = useState<any[]>([])
  const [selectedRowKeys, setSelectedRowKeys] = useState<any[]>([])
  const [expandedRowKeys, setExpandedRowKeys] = useState<any[]>([])
  const [isExpanded, setIsExpanded] = useState(false)

  const searchParamsRef = useRef(searchParams)
  const listApiRef = useRef(listApi)

  useEffect(() => {
    listApiRef.current = listApi
  }, [listApi])

  useEffect(() => {
    searchParamsRef.current = searchParams
  }, [searchParams])

  const loadData = useCallback(async (options: { query?: any } = {}) => {
    const query = options.query ?? searchParamsRef.current
    setLoading(true)
    try {
      const tree = await listApiRef.current(formatRange(query))
      setFullTree(tree || [])
      setTableData(tree || [])
    } catch {
      // 错误提示由 request 拦截器统一处理
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSearch = (values: Record<string, any>) => {
    setSearchParams(values)
    searchParamsRef.current = values
    loadData({ query: values })
  }

  const handleResetSearch = () => {
    setSearchParams({})
    searchParamsRef.current = {}
    loadData({ query: {} })
  }

  const toggleExpand = () => {
    if (isExpanded) {
      setExpandedRowKeys([])
      setIsExpanded(false)
    } else {
      setExpandedRowKeys(collectExpandableKeys(tableData))
      setIsExpanded(true)
    }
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
    () => buildColumns({ buildRowActions }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- buildColumns 由页面稳定提供
    [tableData],
  )

  const { columnChecks, setColumnChecks, visibleColumns } = useTableColumnSettings(allColumns, enableColumnSetting)

  const batchMoreActions = patchStatusApi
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
    fullTree,
    selectedRowKeys,
    setSelectedRowKeys,
    expandedRowKeys,
    setExpandedRowKeys,
    isExpanded,
    columns: visibleColumns,
    columnChecks,
    setColumnChecks,
    enableColumnSetting,
    batchMoreActions,
    batchMoreMenu: null,
    loadData,
    handleSearch,
    handleResetSearch,
    handleBatchDelete,
    toggleExpand,
    scrollX,
  }
}

export default useTreeCrudPage
