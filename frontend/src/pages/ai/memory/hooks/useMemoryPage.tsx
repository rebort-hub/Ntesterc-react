import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { deleteSessionApi, listSessionApi } from '@/api/ai/session'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'

export type MemorySessionRow = Record<string, any>

function resolveSessionId(row: MemorySessionRow) {
  return String(row.session_id ?? row.id ?? '')
}

export function useMemoryPage() {
  const navigate = useNavigate()
  const [keyword, setKeyword] = useState('')
  const [searchTitle, setSearchTitle] = useState('')
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<MemorySessionRow[]>([])
  const [page, setPage] = useState({ current: 1, pageSize: 12, total: 0 })

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await listSessionApi({
        page_no: page.current,
        page_size: page.pageSize,
        ...(searchTitle.trim() ? { title: searchTitle.trim() } : {}),
      })
      setRows((res.records as MemorySessionRow[]) || [])
      setPage((prev) => ({
        ...prev,
        current: Number(res.current) || prev.current,
        pageSize: Number(res.size) || prev.pageSize,
        total: Number(res.total) || 0,
      }))
    } catch (e: any) {
      toast.error(e.message || '加载失败')
      setRows([])
      setPage((prev) => ({ ...prev, total: 0 }))
    } finally {
      setLoading(false)
    }
  }, [page.current, page.pageSize, searchTitle])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const onSearch = useCallback(() => {
    setSearchTitle(keyword)
    setPage((prev) => ({ ...prev, current: 1 }))
  }, [keyword])

  const onReset = useCallback(() => {
    setKeyword('')
    setSearchTitle('')
    setPage((prev) => ({ ...prev, current: 1 }))
  }, [])

  const onPageChange = useCallback((next: { current: number; pageSize: number }) => {
    setPage((prev) => ({ ...prev, current: next.current, pageSize: next.pageSize }))
  }, [])

  const viewSession = useCallback(
    (row: MemorySessionRow) => {
      const id = resolveSessionId(row)
      if (!id) return
      const params = new URLSearchParams()
      params.set('conversationId', id)
      const agentId = Number(row.agent_id || 0)
      if (agentId > 0) params.set('agentId', String(agentId))
      navigate(`/ai/chat?${params.toString()}`)
    },
    [navigate],
  )

  const removeSession = useCallback(
    (row: MemorySessionRow) => {
      const id = resolveSessionId(row)
      if (!id) return
      confirm({
        title: '删除确认',
        content: `确定删除会话「${row.title || '未命名会话'}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteSessionApi([id])
          toast.success('删除成功')
          await loadData()
        },
      })
    },
    [loadData],
  )

  const listTotal = page.total
  const displayRows = useMemo(() => rows, [rows])

  return {
    keyword,
    setKeyword,
    loading,
    rows: displayRows,
    page,
    listTotal,
    onSearch,
    onReset,
    onPageChange,
    viewSession,
    removeSession,
    refresh: loadData,
  }
}

export default useMemoryPage
export { resolveSessionId }
