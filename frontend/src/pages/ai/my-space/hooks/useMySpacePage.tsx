import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  deletePrivateAiAgentApi,
  detailAiAgentApi,
  getPersonalTokenOverviewApi,
  listMyAiAgentApi,
  offlineAiAgentApi,
  publishAiAgentApi,
} from '@/api/ai/agent'
import { createAgentFromImportedFile } from '@/utils/modules/ai/agentJsonImport'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'

export type MySpaceTab = 'all' | 'published' | 'draft'
export type MySpaceSortKey = 'default' | 'name' | 'usage'

function matchesKeyword(row: Record<string, any>, keyword: string) {
  const q = keyword.trim().toLowerCase()
  if (!q) return true
  const hay = `${row.name || ''} ${row.description || ''} ${row.type || ''}`.toLowerCase()
  return hay.includes(q)
}

function sortAgents(list: Record<string, any>[], sortKey: MySpaceSortKey) {
  const next = [...list]
  if (sortKey === 'name') {
    next.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'zh-CN'))
  } else if (sortKey === 'usage') {
    next.sort((a, b) => Number(b.total_usage || 0) - Number(a.total_usage || 0))
  } else {
    next.sort((a, b) => Number(b.updated_time || b.id || 0) - Number(a.updated_time || a.id || 0))
  }
  return next
}

export function useMySpacePage() {
  const navigate = useNavigate()
  const importInputRef = useRef<HTMLInputElement>(null)

  const [overview, setOverview] = useState({ total_tokens: 0, total_chats: 0 })
  const [listTab, setListTab] = useState<MySpaceTab>('all')
  const [keyword, setKeyword] = useState('')
  const [sortKey, setSortKey] = useState<MySpaceSortKey>('default')
  const [page, setPage] = useState({ current: 1, pageSize: 12 })
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<Record<string, any>[]>([])

  const [formVisible, setFormVisible] = useState(false)
  const [editingId, setEditingId] = useState<number>()
  const [publishVisible, setPublishVisible] = useState(false)
  const [publishAgent, setPublishAgent] = useState<any>(null)
  const [publishLoading, setPublishLoading] = useState(false)

  const loadOverview = useCallback(async () => {
    try {
      const res = await getPersonalTokenOverviewApi()
      const data = (res as any)?.data || res || {}
      setOverview({
        total_tokens: Number(data.total_tokens || 0),
        total_chats: Number(data.total_chats || 0),
      })
    } catch {
      /* optional */
    }
  }, [])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await listMyAiAgentApi({ page_no: 1, page_size: 200 })
      setRows((res.records as Record<string, any>[]) || [])
    } catch (e: any) {
      toast.error(e.message || '加载失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadOverview()
    void loadData()
  }, [loadData, loadOverview])

  useEffect(() => {
    setPage((prev) => ({ ...prev, current: 1 }))
  }, [listTab, keyword, sortKey])

  const filteredRows = useMemo(() => {
    let list = rows.filter((row) => matchesKeyword(row, keyword))
    if (listTab === 'published') {
      list = list.filter((row) => row.publish_status === 'published')
    } else if (listTab === 'draft') {
      list = list.filter((row) => row.publish_status !== 'published')
    }
    return sortAgents(list, sortKey)
  }, [keyword, listTab, rows, sortKey])

  const listTotal = filteredRows.length
  const pagedRows = useMemo(() => {
    const start = (page.current - 1) * page.pageSize
    return filteredRows.slice(start, start + page.pageSize)
  }, [filteredRows, page.current, page.pageSize])

  const tabCounts = useMemo(
    () => ({
      all: rows.length,
      published: rows.filter((r) => r.publish_status === 'published').length,
      draft: rows.filter((r) => r.publish_status !== 'published').length,
    }),
    [rows],
  )

  const chat = useCallback(
    (row: Record<string, any>) => {
      navigate(`/ai/chat?agentId=${row.id}`)
    },
    [navigate],
  )

  const edit = useCallback((row: Record<string, any>) => {
    setEditingId(Number(row.id))
    setFormVisible(true)
  }, [])

  const openPublish = useCallback(async (row: Record<string, any>) => {
    const res = await detailAiAgentApi(Number(row.id))
    setPublishAgent((res as any)?.data || res)
    setPublishVisible(true)
  }, [])

  const remove = useCallback(
    (row: Record<string, any>) => {
      confirm({
        title: '删除确认',
        content: `确定删除「${row.name}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deletePrivateAiAgentApi(row.id)
          toast.success('已删除')
          await loadData()
        },
      })
    },
    [loadData],
  )

  const onCreateCommand = (cmd: string) => {
    if (cmd === 'import') {
      importInputRef.current?.click()
      return
    }
    setEditingId(undefined)
    setFormVisible(true)
  }

  const onAgentImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      await createAgentFromImportedFile(file)
      toast.success('智能体导入成功')
      await loadData()
    } catch (err: any) {
      toast.error(err.message || '导入失败，请检查 JSON 格式')
    } finally {
      event.target.value = ''
    }
  }

  const onPublishConfirm = async (payload: any) => {
    if (!publishAgent?.id) return
    setPublishLoading(true)
    try {
      await publishAiAgentApi(publishAgent.id, payload)
      toast.success('发布成功')
      setPublishVisible(false)
      await loadData()
    } finally {
      setPublishLoading(false)
    }
  }

  const onOffline = async () => {
    if (!publishAgent?.id) return
    await offlineAiAgentApi(publishAgent.id)
    toast.success('已下线')
    setPublishVisible(false)
    await loadData()
  }

  const refresh = useCallback(async () => {
    await Promise.all([loadOverview(), loadData()])
  }, [loadData, loadOverview])

  return {
    overview,
    listTab,
    setListTab,
    keyword,
    setKeyword,
    sortKey,
    setSortKey,
    page,
    setPage,
    loading,
    pagedRows,
    listTotal,
    tabCounts,
    importInputRef,
    formVisible,
    setFormVisible,
    editingId,
    publishVisible,
    setPublishVisible,
    publishAgent,
    publishLoading,
    chat,
    edit,
    openPublish,
    remove,
    onCreateCommand,
    onAgentImportFile,
    onPublishConfirm,
    onOffline,
    refresh,
    loadData,
  }
}

export default useMySpacePage
