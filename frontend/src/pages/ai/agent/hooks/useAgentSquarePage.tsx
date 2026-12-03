import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  cloneAiAgentApi,
  detailAiAgentApi,
  listFavoriteAiAgentApi,
  listMyAiAgentApi,
  listSquareAiAgentApi,
  manageAiAgentApi,
  offlineAiAgentApi,
  publishAiAgentApi,
} from '@/api/ai/agent'
import useAgentFavorites from '@/hooks/useAgentFavorites'
import { fetchAllPages } from '@/utils/core/pagination'
import toast from '@/utils/core/toast'

export type AgentSquareTab = 'square' | 'favorites' | 'offline'
export type AgentSortKey = 'default' | 'usage' | 'score' | 'name'

async function findPrivateAgentForPublic(publicId: number) {
  const items = await fetchAllPages(listMyAiAgentApi)
  return items.find((item) => Number(item.public_agent_id) === Number(publicId))
}

function matchesKeyword(row: Record<string, any>, keyword: string) {
  const q = keyword.trim().toLowerCase()
  if (!q) return true
  const hay = `${row.name || ''} ${row.description || ''} ${row.type || ''}`.toLowerCase()
  return hay.includes(q)
}

function sortAgents(list: Record<string, any>[], sortKey: AgentSortKey) {
  const next = [...list]
  if (sortKey === 'usage') {
    next.sort((a, b) => Number(b.total_usage || 0) - Number(a.total_usage || 0))
  } else if (sortKey === 'score') {
    next.sort((a, b) => Number(b.score || 0) - Number(a.score || 0))
  } else if (sortKey === 'name') {
    next.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'zh-CN'))
  } else {
    next.sort(
      (a, b) =>
        Number(a.order_no || 9999) - Number(b.order_no || 9999) ||
        Number(b.score || 0) - Number(a.score || 0) ||
        Number(b.total_usage || 0) - Number(a.total_usage || 0),
    )
  }
  return next
}

export function useAgentSquarePage() {
  const navigate = useNavigate()
  const favorites = useAgentFavorites()

  const [listTab, setListTab] = useState<AgentSquareTab>('square')
  const [keyword, setKeyword] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [listKeyword, setListKeyword] = useState('')
  const [sortKey, setSortKey] = useState<AgentSortKey>('default')
  const [page, setPage] = useState({ current: 1, pageSize: 10 })

  const [loading, setLoading] = useState(false)
  const [squareRows, setSquareRows] = useState<Record<string, any>[]>([])
  const [extraRows, setExtraRows] = useState<Record<string, any>[]>([])

  const [manageVisible, setManageVisible] = useState(false)
  const [manageAgent, setManageAgent] = useState<any>(null)
  const [manageLoading, setManageLoading] = useState(false)
  const [formVisible, setFormVisible] = useState(false)

  const loadSquare = useCallback(async () => {
    setLoading(true)
    try {
      const res = await listSquareAiAgentApi({
        page_no: 1,
        page_size: 100,
      })
      setSquareRows((res.records as Record<string, any>[]) || [])
    } catch (e: any) {
      toast.error(e.message || '加载失败')
      setSquareRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  const loadExtra = useCallback(async (tab: AgentSquareTab) => {
    if (tab === 'square') return
    setLoading(true)
    try {
      if (tab === 'favorites') {
        const res = await listFavoriteAiAgentApi()
        setExtraRows(Array.isArray(res) ? (res as Record<string, any>[]) : [])
        return
      }
      const linked = (await fetchAllPages(listMyAiAgentApi)).filter((item) => Number(item.public_agent_id) > 0)
      const details = await Promise.all(
        linked.map((item) => detailAiAgentApi(Number(item.public_agent_id)).catch(() => null)),
      )
      setExtraRows(
        details
          .map((item) => (item && typeof item === 'object' ? (item as Record<string, any>) : null))
          .filter((row): row is Record<string, any> => {
            return !!row && row.publish_status === 'offline' && !!row.can_manage
          }),
      )
    } catch (e: any) {
      toast.error(e.message || '加载失败')
      setExtraRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (listTab === 'square') void loadSquare()
    else void loadExtra(listTab)
  }, [listTab, loadExtra, loadSquare])

  useEffect(() => {
    void favorites.load()
  }, [favorites.load])

  const refresh = useCallback(async () => {
    if (listTab === 'square') await loadSquare()
    else await loadExtra(listTab)
    if (listTab === 'favorites') await favorites.load()
  }, [favorites, listTab, loadExtra, loadSquare])

  const sourceRows = listTab === 'square' ? squareRows : extraRows

  const scopedRows = useMemo(() => {
    let list = sourceRows.filter((row) => matchesKeyword(row, keyword))
    if (typeFilter !== 'all') {
      list = list.filter((row) => String(row.type || '') === typeFilter)
    }
    return list
  }, [keyword, sourceRows, typeFilter])

  const typeOptions = useMemo(() => {
    const set = new Set<string>()
    sourceRows.forEach((row) => {
      if (row.type) set.add(String(row.type))
    })
    return [
      { id: 'all', value: 'all', label: '全部类型' },
      ...Array.from(set).map((value) => ({ id: value, value, label: value })),
    ]
  }, [sourceRows])

  const featuredRows = useMemo(() => sortAgents(scopedRows, 'default').slice(0, 8), [scopedRows])

  const filteredAll = useMemo(() => {
    const list = scopedRows.filter((row) => matchesKeyword(row, listKeyword))
    return sortAgents(list, sortKey)
  }, [listKeyword, scopedRows, sortKey])

  const pagedRows = useMemo(() => {
    const start = (page.current - 1) * page.pageSize
    return filteredAll.slice(start, start + page.pageSize)
  }, [filteredAll, page.current, page.pageSize])

  useEffect(() => {
    setPage((prev) => ({ ...prev, current: 1 }))
  }, [listTab, keyword, typeFilter, listKeyword, sortKey])

  const chat = useCallback((row: Record<string, any>) => navigate(`/ai/chat?agentId=${row.id}`), [navigate])

  const toggleFavorite = useCallback(
    async (row: Record<string, any>) => {
      const added = await favorites.toggle(row.id)
      toast.success(added ? '已收藏' : '已取消收藏')
      if (listTab === 'favorites') await refresh()
    },
    [favorites, listTab, refresh],
  )

  const clone = useCallback(
    async (row: Record<string, any>) => {
      await cloneAiAgentApi(row.id)
      toast.success('已复制到我的空间')
      await refresh()
    },
    [refresh],
  )

  const openManage = useCallback(async (row: Record<string, any>) => {
    const res = await detailAiAgentApi(row.id)
    setManageAgent(res && typeof res === 'object' ? res : null)
    setManageVisible(true)
  }, [])

  const onManageConfirm = useCallback(
    async (payload: any) => {
      if (!manageAgent?.id) return
      setManageLoading(true)
      try {
        if (manageAgent.publish_status === 'offline') {
          const privateAgent = await findPrivateAgentForPublic(manageAgent.id)
          if (!privateAgent?.id) {
            toast.error('未找到关联的私有智能体，请在我的空间中重新发布')
            return
          }
          await publishAiAgentApi(Number(privateAgent.id), payload)
          toast.success('已重新上线')
        } else {
          await manageAiAgentApi(manageAgent.id, payload)
          toast.success('保存成功')
        }
        setManageVisible(false)
        await refresh()
      } finally {
        setManageLoading(false)
      }
    },
    [manageAgent, refresh],
  )

  const onManageOffline = useCallback(async () => {
    if (!manageAgent?.id) return
    await offlineAiAgentApi(manageAgent.id)
    toast.success('已下线')
    setManageVisible(false)
    await refresh()
  }, [manageAgent, refresh])

  return {
    listTab,
    setListTab,
    keyword,
    setKeyword,
    typeFilter,
    setTypeFilter,
    listKeyword,
    setListKeyword,
    sortKey,
    setSortKey,
    page,
    setPage,
    loading,
    featuredRows,
    pagedRows,
    listTotal: filteredAll.length,
    typeOptions,
    favorites,
    formVisible,
    setFormVisible,
    manageVisible,
    manageAgent,
    manageLoading,
    setManageVisible,
    chat,
    toggleFavorite,
    clone,
    openManage,
    onManageConfirm,
    onManageOffline,
    refresh,
  }
}

export default useAgentSquarePage
