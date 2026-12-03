import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { ApiAutoCollectionAPI, ApiAutoRequestAPI, ApiAutoSyncAPI } from '@/api/apitest'

import { IconArrowLeft, IconArrowsExchange } from '@tabler/icons-react'
import { echarts, type EChartsType } from '@/lib/echarts'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Checkbox } from '@ntestercui/Checkbox'
import Switch from '@ntestercui/Switch'
import Segment from '@ntestercui/Segment'
import Steps from '@ntestercui/Steps'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import TablePagination from '@/components/core/tables/TablePagination'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { unwrapArray } from '../../utils'
import {
  CURRENT_PROJECT_SOURCE,
  defaultWizard,
  kindLabel,
  loadSyncDraft,
  saveSyncDraft,
  statusLabel,
  statusTagType,
  taskStatusTag,
  type ApiSyncDraft,
  type DataSourceKind,
  type SyncDataSource,
} from '../../utils/useApiSyncDraft'
import { AsideSearch, StudioEmptyTip, StudioSubTabs } from './studio'

const WIZARD_STEPS = [
  { title: '选择数据源' },
  { title: '配置同步规则' },
  { title: '预览与确认' },
  { title: '完成' },
]

const CONTENT_TABS = [
  { key: 'collection', label: '按接口集合同步' },
  { key: 'single', label: '按单个接口同步' },
  { key: 'tag', label: '按标签同步' },
]

const CONFLICT_ITEMS = [
  { id: 'source_wins', label: '更新目标数据（以源为准）', value: 'source_wins' },
  { id: 'skip', label: '跳过冲突项', value: 'skip' },
  { id: 'keep_target', label: '保留目标数据', value: 'keep_target' },
]

const DS_KIND_ITEMS = [
  { id: 'platform', label: kindLabel('platform'), value: 'platform' },
  { id: 'database', label: kindLabel('database'), value: 'database' },
  { id: 'other', label: kindLabel('other'), value: 'other' },
]

const STATS_RANGE_ITEMS = [
  { id: '7d', label: '近 7 天', value: '7d' },
  { id: '30d', label: '近 30 天', value: '30d' },
]

const DS_PAGE_SIZE = 8

interface TreeNode {
  key: string
  title: string
  children?: TreeNode[]
}

function dsIcon(kind: DataSourceKind) {
  if (kind === 'database') return '🗄'
  if (kind === 'other') return '📁'
  return '🔗'
}

function parseBackendTargetId(id: string): number | null {
  if (!id.startsWith('target_')) return null
  const num = Number(id.slice(7))
  return Number.isFinite(num) ? num : null
}

function mapTargetRow(row: {
  id: number
  name?: string
  target_type?: string
  base_url?: string
  last_sync_at?: string | null
}): SyncDataSource {
  return {
    id: `target_${row.id}`,
    name: row.name || row.target_type || `目标 ${row.id}`,
    kind: 'platform',
    url: row.base_url || '',
    status: row.last_sync_at ? 'connected' : 'unconfigured',
  }
}

function SyncCheckableTree({
  nodes,
  checkedKeys,
  onChange,
  search,
}: {
  nodes: TreeNode[]
  checkedKeys: string[]
  onChange: (keys: string[]) => void
  search: string
}) {
  const q = search.trim().toLowerCase()
  const root = nodes[0]
  const cols = root?.children || []

  const toggleCol = (col: TreeNode, checked: boolean) => {
    const childKeys = (col.children || []).map((c) => c.key)
    const set = new Set(checkedKeys)
    if (checked) {
      set.add(col.key)
      for (const k of childKeys) set.add(k)
    } else {
      set.delete(col.key)
      for (const k of childKeys) set.delete(k)
    }
    onChange([...set])
  }

  const toggleReq = (key: string, checked: boolean) => {
    const set = new Set(checkedKeys)
    if (checked) set.add(key)
    else set.delete(key)
    onChange([...set])
  }

  const visibleCols = cols
    .map((col) => {
      const children = col.children || []
      const filteredChildren = q
        ? children.filter((c) => c.title.toLowerCase().includes(q))
        : children
      if (q && !col.title.toLowerCase().includes(q) && !filteredChildren.length) return null
      return { col, filteredChildren }
    })
    .filter(Boolean) as { col: TreeNode; filteredChildren: TreeNode[] }[]

  if (!root) return <p className="tab-hint tab-hint--padded">暂无集合</p>

  return (
    <div className="api-sync-tree">
      <p className="api-export-tree-all">{root.title}</p>
      {visibleCols.length ? (
        visibleCols.map(({ col, filteredChildren }) => (
          <div key={col.key} className="api-export-tree-group">
            <label className="api-export-tree-item">
              <Checkbox
                checked={checkedKeys.includes(col.key)}
                onCheckedChange={(v) => toggleCol(col, v === true)}
              />
              <span>{col.title}</span>
            </label>
            {filteredChildren.map((req) => (
              <label key={req.key} className="api-export-tree-item api-sync-tree-req">
                <Checkbox
                  checked={checkedKeys.includes(req.key)}
                  onCheckedChange={(v) => toggleReq(req.key, v === true)}
                />
                <span>{req.title}</span>
              </label>
            ))}
          </div>
        ))
      ) : (
        <p className="tab-hint">无匹配项</p>
      )}
    </div>
  )
}

export function SyncPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [draft, setDraft] = useState<ApiSyncDraft>(() => loadSyncDraft(projectId))
  const [wizardStep, setWizardStep] = useState(0)
  const [running, setRunning] = useState(false)
  const [lastTaskSummary, setLastTaskSummary] = useState('')
  const [dsSearch, setDsSearch] = useState('')
  const [dsType, setDsType] = useState<'all' | DataSourceKind>('all')
  const [dsPage, setDsPage] = useState(1)
  const [treeSearch, setTreeSearch] = useState('')
  const [syncTree, setSyncTree] = useState<TreeNode[]>([])
  const [dsDialogOpen, setDsDialogOpen] = useState(false)
  const [editDsOpen, setEditDsOpen] = useState(false)
  const [editingTargetId, setEditingTargetId] = useState<number | null>(null)
  const [editDs, setEditDs] = useState({ name: '', url: '' })
  const [newDs, setNewDs] = useState({ name: '', kind: 'platform' as DataSourceKind, url: '' })
  const [statsRange, setStatsRange] = useState('7d')
  const [ruleNaming, setRuleNaming] = useState<'keep' | 'prefix'>('keep')
  const [rulePrefix, setRulePrefix] = useState('test_')
  const [ruleMirrorFolder, setRuleMirrorFolder] = useState(true)
  const [openapiImportOpen, setOpenapiImportOpen] = useState(false)
  const [openapiImporting, setOpenapiImporting] = useState(false)
  const [openapiForm, setOpenapiForm] = useState({
    openapi_export_url: '',
    bearer_token: '',
    environment_name: '',
  })

  const trendRef = useRef<HTMLDivElement>(null)
  const sideTrendRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<EChartsType | null>(null)
  const sideChartRef = useRef<EChartsType | null>(null)

  const wizard = draft.wizard

  const allDataSources = useMemo(
    () => [CURRENT_PROJECT_SOURCE, ...draft.dataSources],
    [draft.dataSources],
  )

  const filteredDataSources = useMemo(() => {
    let rows = draft.dataSources
    if (dsType !== 'all') rows = rows.filter((d) => d.kind === dsType)
    const q = dsSearch.trim().toLowerCase()
    if (q) {
      rows = rows.filter(
        (d) => d.name.toLowerCase().includes(q) || d.url.toLowerCase().includes(q),
      )
    }
    return rows
  }, [draft.dataSources, dsType, dsSearch])

  const dsTypeTabs = useMemo(
    () => [
      { key: 'all' as const, label: '全部', count: draft.dataSources.length },
      {
        key: 'platform' as const,
        label: '平台',
        count: draft.dataSources.filter((d) => d.kind === 'platform').length,
      },
      {
        key: 'database' as const,
        label: '数据库',
        count: draft.dataSources.filter((d) => d.kind === 'database').length,
      },
      {
        key: 'other' as const,
        label: '其他',
        count: draft.dataSources.filter((d) => d.kind === 'other').length,
      },
    ],
    [draft.dataSources],
  )

  const pagedDataSources = useMemo(() => {
    const start = (dsPage - 1) * DS_PAGE_SIZE
    return filteredDataSources.slice(start, start + DS_PAGE_SIZE)
  }, [filteredDataSources, dsPage])

  const flatRequests = useMemo(() => {
    const rows: TreeNode[] = []
    for (const col of syncTree[0]?.children || []) {
      for (const req of col.children || []) rows.push(req)
    }
    const q = treeSearch.trim().toLowerCase()
    return q ? rows.filter((r) => r.title.toLowerCase().includes(q)) : rows
  }, [syncTree, treeSearch])

  const selectionSummary = useMemo(() => {
    if (wizard.contentTab === 'tag') {
      return wizard.tagFilter.trim()
        ? `标签过滤: ${wizard.tagFilter.trim()}`
        : '未填写标签关键字'
    }
    const colN = wizard.checkedKeys.filter((k) => k.startsWith('col_')).length
    const reqN = wizard.checkedKeys.filter((k) => k.startsWith('req_')).length
    return wizard.checkedKeys.length ? `已选择: ${colN} 个集合, ${reqN} 个接口` : '未选择内容'
  }, [wizard.checkedKeys, wizard.contentTab, wizard.tagFilter])

  const stats = useMemo(() => {
    const total = draft.taskRecords.length
    const success = draft.taskRecords.filter((r) => r.status === 'success').length
    const fail = draft.taskRecords.filter((r) => r.status === 'failed').length
    const rate = total ? Math.round((success / total) * 1000) / 10 : 0
    return { total, success, fail, rate }
  }, [draft.taskRecords])

  const conflictLabel = useMemo(() => {
    const m: Record<string, string> = {
      source_wins: '更新目标数据（以源为准）',
      skip: '跳过冲突项',
      keep_target: '保留目标数据',
    }
    return m[wizard.conflictStrategy] || wizard.conflictStrategy
  }, [wizard.conflictStrategy])

  const relatedSummary = useMemo(() => {
    const items: string[] = []
    if (wizard.syncCases) items.push('接口用例')
    if (wizard.syncDocs) items.push('接口文档')
    if (wizard.syncMock) items.push('Mock 数据')
    if (wizard.syncScripts) items.push('公共脚本')
    if (wizard.syncEnums) items.push('枚举/字典')
    if (wizard.syncEnv) items.push('环境配置')
    return items.length ? items.join('、') : '无'
  }, [wizard])

  const sourceDs = allDataSources.find((d) => d.id === wizard.sourceId)
  const targetDs = draft.dataSources.find((d) => d.id === wizard.targetId)

  const sourceSelectItems = useMemo(
    () => allDataSources.map((d) => ({ id: d.id, label: d.name, value: d.id })),
    [allDataSources],
  )

  const targetSelectItems = useMemo(
    () => draft.dataSources.map((d) => ({ id: d.id, label: d.name, value: d.id })),
    [draft.dataSources],
  )

  const persist = useCallback(
    (next: ApiSyncDraft) => {
      setDraft(next)
      saveSyncDraft(projectId, next)
    },
    [projectId],
  )

  const updateWizard = useCallback(
    (patch: Partial<typeof wizard>) => {
      persist({ ...draft, wizard: { ...wizard, ...patch } })
    },
    [draft, persist, wizard],
  )

  const initTrendChart = useCallback(
    (
      target: HTMLDivElement | null,
      chartHolder: { current: EChartsType | null },
      data = draft.trend7d,
    ) => {
      chartHolder.current?.dispose()
      if (!target) return
      const c = echarts.init(target)
      c.setOption({
        title: { text: '同步数据量趋势', left: 0, textStyle: { fontSize: 12 } },
        grid: { left: 36, right: 12, top: 36, bottom: 24 },
        xAxis: { type: 'category', data: data.map((p) => p.date) },
        yAxis: { type: 'value', minInterval: 1 },
        series: [
          {
            type: 'line',
            smooth: true,
            data: data.map((p) => p.count),
            areaStyle: { opacity: 0.12 },
          },
        ],
      })
      chartHolder.current = c
    },
    [draft.trend7d],
  )

  const initAllCharts = useCallback(() => {
    initTrendChart(trendRef.current, chartRef)
    initTrendChart(sideTrendRef.current, sideChartRef)
  }, [initTrendChart])

  const loadSyncTree = useCallback(async () => {
    try {
      const [cols, reqs] = await Promise.all([
        ApiAutoCollectionAPI.listCollection({ project_id: projectId }),
        ApiAutoRequestAPI.listRequest({ project_id: projectId }),
      ])
      const colList = unwrapArray<{
        id: number
        name: string
        steps?: Array<{ request_id?: number }>
      }>(cols)
      const reqList = unwrapArray<{ id: number; name?: string; method?: string }>(reqs)
      const reqById = new Map(reqList.map((r) => [r.id, r]))
      setSyncTree([
        {
          key: 'all',
          title: `全部集合 (共 ${colList.length} 个)`,
          children: colList.map((c) => ({
            key: `col_${c.id}`,
            title: `${c.name} (${(c.steps || []).length})`,
            children: (c.steps || [])
              .map((s) => {
                const r = reqById.get(Number(s.request_id))
                return r
                  ? { key: `req_${r.id}`, title: `${r.method || 'GET'} ${r.name || r.id}` }
                  : null
              })
              .filter(Boolean) as TreeNode[],
          })),
        },
      ])
    } catch {
      setSyncTree([{ key: 'all', title: '全部集合', children: [] }])
    }
  }, [projectId])

  const loadBackendSyncData = useCallback(async () => {
    const current = loadSyncDraft(projectId)
    try {
      const [targets, records] = await Promise.all([
        ApiAutoSyncAPI.listSyncTarget(projectId),
        ApiAutoSyncAPI.listSyncRecord(projectId),
      ])
      const apiTargets = unwrapArray<{
        id: number
        name?: string
        target_type?: string
        base_url?: string
        last_sync_at?: string | null
      }>(targets).map(mapTargetRow)
      const apiRecords = unwrapArray<{
        id: number
        source_name?: string
        target_name?: string
        created_time?: string
        sync_status?: string
        summary?: string
        duration_sec?: number
      }>(records).map((r) => ({
        id: `rec_${r.id}`,
        title: `${r.source_name || ''} → ${r.target_name || ''}`,
        sourceName: r.source_name || '',
        targetName: r.target_name || '',
        createdAt: r.created_time || new Date().toLocaleString('zh-CN'),
        status: (r.sync_status === 'failed' ? 'failed' : 'success') as 'success' | 'failed',
        summary: r.summary || '',
        durationSec: r.duration_sec || 0,
        operator: '系统',
      }))
      const mergedWizard = { ...defaultWizard(), ...current.wizard }
      if (!mergedWizard.targetId && apiTargets[0]) {
        mergedWizard.targetId = apiTargets[0].id
      }
      persist({
        ...current,
        dataSources: apiTargets,
        taskRecords: apiRecords.slice(0, 20),
        wizard: mergedWizard,
      })
    } catch {
      /* 保留本地草稿 */
    }
  }, [persist, projectId])

  const executeSync = useCallback(async () => {
    setRunning(true)
    try {
      const colN = wizard.checkedKeys.filter((k) => k.startsWith('col_')).length
      const reqN = wizard.checkedKeys.filter((k) => k.startsWith('req_')).length
      const source = allDataSources.find((d) => d.id === wizard.sourceId)
      const target = draft.dataSources.find((d) => d.id === wizard.targetId)
      const targetBackendId = target ? parseBackendTargetId(target.id) : null

      if (!targetBackendId) {
        toast.warning('请选择已注册的后端同步目标（平台类型需填写 URL 并创建）')
        return
      }

      const collectionIds = wizard.checkedKeys
        .filter((k) => k.startsWith('col_'))
        .map((k) => Number(k.slice(4)))
        .filter((n) => Number.isFinite(n))
      const requestIds = wizard.checkedKeys
        .filter((k) => k.startsWith('req_'))
        .map((k) => Number(k.slice(4)))
        .filter((n) => Number.isFinite(n))

      await ApiAutoSyncAPI.pushSync(projectId, {
        sync_target_id: targetBackendId,
        include_collections: wizard.contentTab === 'collection' && collectionIds.length > 0,
        collection_ids: collectionIds.length ? collectionIds : undefined,
        request_ids: requestIds.length ? requestIds : undefined,
        sync_mode: wizard.contentTab,
        tag_filter: wizard.contentTab === 'tag' ? wizard.tagFilter : undefined,
        source_name: source?.name || '当前项目',
      })

      const summary =
        wizard.contentTab === 'tag'
          ? `按标签「${wizard.tagFilter.trim()}」同步`
          : `同步 ${colN || 1} 集合, ${reqN || colN * 2} 接口`
      setLastTaskSummary(summary)
      setWizardStep(3)
      setTimeout(initAllCharts, 0)
      toast.success('同步任务已完成')
      await loadBackendSyncData()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '同步失败')
    } finally {
      setRunning(false)
    }
  }, [
    allDataSources,
    draft.dataSources,
    initAllCharts,
    loadBackendSyncData,
    projectId,
    wizard.checkedKeys,
    wizard.contentTab,
    wizard.sourceId,
    wizard.tagFilter,
    wizard.targetId,
  ])

  const onNext = useCallback(() => {
    if (wizardStep === 0) {
      if (!wizard.sourceId || !wizard.targetId) {
        toast.warning('请选择源与目标数据源')
        return
      }
      if (wizard.sourceId === wizard.targetId) {
        toast.warning('源与目标不能相同')
        return
      }
      if (wizard.contentTab === 'tag') {
        if (!wizard.tagFilter.trim()) {
          toast.warning('请填写标签/编码关键字')
          return
        }
      } else if (!wizard.checkedKeys.length) {
        toast.warning('请至少选择一项同步内容')
        return
      }
      setWizardStep(1)
      return
    }
    if (wizardStep === 1) {
      setWizardStep(2)
      return
    }
    if (wizardStep === 2) void executeSync()
  }, [executeSync, wizard, wizardStep])

  const onCancel = useCallback(() => {
    setWizardStep(0)
    updateWizard(defaultWizard())
  }, [updateWizard])

  const openEditTarget = useCallback((ds: SyncDataSource) => {
    const backendId = parseBackendTargetId(ds.id)
    if (!backendId) return
    setEditingTargetId(backendId)
    setEditDs({ name: ds.name, url: ds.url })
    setEditDsOpen(true)
  }, [])

  const removeTarget = useCallback(
    (ds: SyncDataSource, e: MouseEvent) => {
      e.stopPropagation()
      const backendId = parseBackendTargetId(ds.id)
      if (!backendId) return
      confirm({
        title: '删除同步目标',
        content: `确定删除「${ds.name}」？`,
        onOk: async () => {
          try {
            await ApiAutoSyncAPI.deleteSyncTarget([backendId])
            toast.success('已删除')
            await loadBackendSyncData()
          } catch (error) {
            toast.error(error instanceof Error ? error.message : '删除失败')
          }
        },
      })
    },
    [loadBackendSyncData],
  )

  const submitEditTarget = useCallback(async () => {
    if (!editingTargetId || !editDs.name.trim()) {
      toast.warning('请填写名称')
      return
    }
    try {
      await ApiAutoSyncAPI.updateSyncTarget(editingTargetId, {
        project_id: projectId,
        name: editDs.name.trim(),
        base_url: editDs.url.trim(),
        target_type: 'platform',
      })
      setEditDsOpen(false)
      toast.success('已更新')
      await loadBackendSyncData()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '更新失败')
    }
  }, [editDs.name, editDs.url, editingTargetId, loadBackendSyncData, projectId])

  const submitNewDataSource = useCallback(async () => {
    if (!newDs.name.trim()) {
      toast.warning('请填写名称')
      return
    }
    if (newDs.kind === 'platform' && newDs.url.trim()) {
      try {
        const res = (await ApiAutoSyncAPI.createSyncTarget({
          project_id: projectId,
          target_type: 'platform',
          name: newDs.name.trim(),
          base_url: newDs.url.trim(),
        })) as { id?: number }
        if (res?.id) {
          await loadBackendSyncData()
          setDsDialogOpen(false)
          setNewDs({ name: '', kind: 'platform', url: '' })
          toast.success('已创建同步目标')
          return
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '创建失败')
        return
      }
    }
    toast.warning('请填写平台 URL，同步目标需在后端注册')
  }, [loadBackendSyncData, newDs, projectId])

  const submitOpenapiImport = useCallback(async () => {
    const url = openapiForm.openapi_export_url.trim()
    if (!url) {
      toast.warning('请填写 OpenAPI 导出地址')
      return
    }
    setOpenapiImporting(true)
    try {
      const res = await ApiAutoSyncAPI.importOpenapiSync(projectId, {
        openapi_export_url: url,
        bearer_token: openapiForm.bearer_token.trim() || undefined,
        environment_name: openapiForm.environment_name.trim() || undefined,
      })
      toast.success('OpenAPI 导入完成')
      setOpenapiImportOpen(false)
      setOpenapiForm({ openapi_export_url: '', bearer_token: '', environment_name: '' })
      if (res && typeof res === 'object') {
        const summary = (res as { summary?: string }).summary
        if (summary) toast.info(summary)
      }
      await loadBackendSyncData()
      await loadSyncTree()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导入失败')
    } finally {
      setOpenapiImporting(false)
    }
  }, [loadBackendSyncData, loadSyncTree, openapiForm, projectId])

  useEffect(() => {
    setDraft(loadSyncDraft(projectId))
    setWizardStep(0)
    setLastTaskSummary('')
    void loadSyncTree()
    void loadBackendSyncData()
    setTimeout(initAllCharts, 0)
    return () => {
      chartRef.current?.dispose()
      sideChartRef.current?.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- project/reload reset
  }, [projectId, reloadToken])

  useEffect(() => {
    setTimeout(initAllCharts, 0)
  }, [draft.trend7d, statsRange, initAllCharts])

  useEffect(() => {
    setDsPage(1)
  }, [dsType, dsSearch])

  useEffect(() => {
    updateWizard({ checkedKeys: [] })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset selection on tab change
  }, [wizard.contentTab])

  return (
    <div className="api-sync-page art-full-height">
      <div className="api-sync-workbench">
        <aside className="studio-aside api-sync-aside">
          <div className="api-sync-aside__head">
            <span>数据源列表</span>
            <div className="inline-flex flex-wrap gap-1">
              <Button size="sm" variant="light" colors="primary" onClick={() => setOpenapiImportOpen(true)}>
                OpenAPI 导入
              </Button>
              <Button size="sm" colors="primary" onClick={() => setDsDialogOpen(true)}>
                + 新建数据源
              </Button>
            </div>
          </div>
          <div className="aside-toolbar">
            <AsideSearch value={dsSearch} onChange={setDsSearch} placeholder="搜索名称/URL" />
          </div>
          <div className="api-sync-ds-tabs">
            {dsTypeTabs.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`api-sync-ds-tab${dsType === t.key ? ' is-active' : ''}`}
                onClick={() => setDsType(t.key)}
              >
                {t.label} ({t.count})
              </button>
            ))}
          </div>
          <div className="api-sync-ds-scroll">
            {!pagedDataSources.length ? (
              <StudioEmptyTip>暂无同步目标，请先新建</StudioEmptyTip>
            ) : (
              <ul className="api-sync-ds-list">
                {pagedDataSources.map((ds) => (
                  <li
                    key={ds.id}
                    className={`api-sync-ds-item${
                      wizard.sourceId === ds.id || wizard.targetId === ds.id ? ' is-active' : ''
                    }`}
                    onClick={() => updateWizard({ targetId: ds.id })}
                  >
                    <span className="api-sync-ds-item__icon">{dsIcon(ds.kind)}</span>
                    <div className="api-sync-ds-item__main">
                      <div className="api-sync-ds-item__head">
                        <span className="api-sync-ds-item__name">{ds.name}</span>
                        <Tag size="sm" bordered colors={statusTagType(ds.status)}>
                          {statusLabel(ds.status)}
                        </Tag>
                        {parseBackendTargetId(ds.id) ? (
                          <span className="api-sync-ds-item__ops" onClick={(e) => e.stopPropagation()}>
                            <Button size="sm" variant="light" colors="primary" onClick={() => openEditTarget(ds)}>
                              编辑
                            </Button>
                            <Button size="sm" variant="light" colors="danger" onClick={(e) => removeTarget(ds, e)}>
                              删除
                            </Button>
                          </span>
                        ) : null}
                      </div>
                      <span className="api-sync-ds-item__url" title={ds.url || undefined}>
                        {ds.url || '—'}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <footer className="api-sync-aside__foot">
            <TablePagination
              simple
              current={dsPage}
              pageSize={DS_PAGE_SIZE}
              total={filteredDataSources.length}
              onChange={({ current }) => setDsPage(current)}
            />
          </footer>
        </aside>

        <main className="api-sync-main">
          <header className="api-sync-main__head">
            <div className="api-sync-main__head-left">
              {wizardStep > 0 ? (
                <Button size="sm" variant="light" colors="neutral" onClick={() => setWizardStep(0)}>
                  <IconArrowLeft size={16} />
                </Button>
              ) : null}
              <h2>新建数据同步任务</h2>
            </div>
          </header>

          <Steps
            current={wizardStep}
            size="small"
            className="api-sync-steps"
            items={WIZARD_STEPS}
          />

          <div className="api-sync-body-scroll">
            {wizardStep === 0 ? (
              <>
                <section className="api-sync-section">
                  <div className="api-sync-endpoints">
                    <div className="api-sync-endpoint">
                      <label>源数据源</label>
                      <Select
                        size="sm"
                        className="w-full"
                        value={wizard.sourceId}
                        items={sourceSelectItems}
                        onValueChange={(v) => updateWizard({ sourceId: v })}
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="bordered"
                      colors="neutral"
                      className="api-sync-swap"
                      onClick={() =>
                        updateWizard({ sourceId: wizard.targetId, targetId: wizard.sourceId })
                      }
                    >
                      <IconArrowsExchange size={16} />
                    </Button>
                    <div className="api-sync-endpoint">
                      <label>目标数据源</label>
                      <Select
                        size="sm"
                        className="w-full"
                        value={wizard.targetId}
                        items={targetSelectItems}
                        onValueChange={(v) => updateWizard({ targetId: v })}
                      />
                    </div>
                  </div>

                  <h3 className="api-sync-section__title">选择同步内容</h3>
                  <StudioSubTabs
                    className="api-sync-content-tabs"
                    tabClassName="api-sync-content-tab"
                    activeKey={wizard.contentTab}
                    items={CONTENT_TABS}
                    onChange={(key) =>
                      updateWizard({ contentTab: key as typeof wizard.contentTab })
                    }
                  />

                  {wizard.contentTab === 'collection' ? (
                    <>
                      <Input
                        size="sm"
                        value={treeSearch}
                        onChange={(e) => setTreeSearch(e.target.value)}
                        placeholder="搜索集合/接口"
                        className="mb-2"
                      />
                      <SyncCheckableTree
                        nodes={syncTree}
                        checkedKeys={wizard.checkedKeys}
                        onChange={(keys) => updateWizard({ checkedKeys: keys })}
                        search={treeSearch}
                      />
                      <div className="api-sync-tree-foot">
                        <span>{selectionSummary}</span>
                        <Button size="sm" variant="light" colors="primary" onClick={() => updateWizard({ checkedKeys: [] })}>
                          清空选择
                        </Button>
                      </div>
                    </>
                  ) : null}

                  {wizard.contentTab === 'single' ? (
                    <>
                      <Input
                        size="sm"
                        value={treeSearch}
                        onChange={(e) => setTreeSearch(e.target.value)}
                        placeholder="搜索接口"
                        className="mb-2"
                      />
                      <div className="api-sync-tree">
                        {flatRequests.map((req) => (
                          <label key={req.key} className="api-export-tree-item">
                            <Checkbox
                              checked={wizard.checkedKeys.includes(req.key)}
                              onCheckedChange={(v) =>
                                updateWizard({ checkedKeys: v === true ? [req.key] : [] })
                              }
                            />
                            <span>{req.title}</span>
                          </label>
                        ))}
                        {!flatRequests.length ? <p className="tab-hint">暂无接口</p> : null}
                      </div>
                      <p className="tab-hint">单接口模式：请仅勾选一个接口</p>
                    </>
                  ) : null}

                  {wizard.contentTab === 'tag' ? (
                    <div className="api-workbench__form">
                      <FormField name="标签/编码关键字">
                        <Input
                          size="sm"
                          value={wizard.tagFilter}
                          placeholder="匹配接口 code / name / path"
                          onChange={(e) => updateWizard({ tagFilter: e.target.value })}
                        />
                      </FormField>
                      <p className="tab-hint">将同步所有名称、编码或路径包含该关键字的接口</p>
                    </div>
                  ) : null}
                </section>

                <section className="api-sync-section api-sync-options">
                  <h3 className="api-sync-section__title">同步选项</h3>
                  <div className="api-workbench__form">
                    <FormField name="冲突策略">
                      <Select
                        size="sm"
                        value={wizard.conflictStrategy}
                        items={CONFLICT_ITEMS}
                        onValueChange={(v) => updateWizard({ conflictStrategy: v })}
                      />
                    </FormField>
                    <FormField name=" ">
                      <label className="inline-flex items-center gap-2">
                        <Checkbox
                          checked={wizard.deleteOrphans}
                          onCheckedChange={(v) => updateWizard({ deleteOrphans: v === true })}
                        />
                        <span>删除源数据中不存在的数据</span>
                      </label>
                    </FormField>
                    <FormField name="关联资源">
                      <div className="api-sync-related-checks">
                        <label className="inline-flex items-center gap-2">
                          <Checkbox checked={wizard.syncCases} onCheckedChange={(v) => updateWizard({ syncCases: v === true })} />
                          <span>接口用例</span>
                        </label>
                        <label className="inline-flex items-center gap-2">
                          <Checkbox checked={wizard.syncDocs} onCheckedChange={(v) => updateWizard({ syncDocs: v === true })} />
                          <span>接口文档</span>
                        </label>
                        <label className="inline-flex items-center gap-2">
                          <Checkbox checked={wizard.syncMock} onCheckedChange={(v) => updateWizard({ syncMock: v === true })} />
                          <span>Mock 数据</span>
                        </label>
                        <label className="inline-flex items-center gap-2">
                          <Checkbox checked={wizard.syncScripts} onCheckedChange={(v) => updateWizard({ syncScripts: v === true })} />
                          <span>公共脚本</span>
                        </label>
                        <label className="inline-flex items-center gap-2">
                          <Checkbox checked={wizard.syncEnums} onCheckedChange={(v) => updateWizard({ syncEnums: v === true })} />
                          <span>枚举/字典</span>
                        </label>
                        <label className="inline-flex items-center gap-2">
                          <Checkbox checked={wizard.syncEnv} onCheckedChange={(v) => updateWizard({ syncEnv: v === true })} />
                          <span>环境配置</span>
                        </label>
                      </div>
                    </FormField>
                    <FormField name="定时同步">
                      <Switch
                        checked={wizard.scheduleEnabled}
                        onCheckedChange={(v) => updateWizard({ scheduleEnabled: v })}
                      />
                    </FormField>
                    <FormField name="备注">
                      <Textarea
                        rows={2}
                        maxLength={200}
                        placeholder="可选"
                        value={wizard.remark}
                        onChange={(e) => updateWizard({ remark: e.target.value })}
                      />
                    </FormField>
                  </div>
                </section>
              </>
            ) : null}

            {wizardStep === 1 ? (
              <section className="api-sync-section">
                <h3 className="api-sync-section__title">配置同步规则</h3>
                <p className="tab-hint mb-3">
                  平台类数据源已对接后端同步目标；选择 target_* 数据源时将调用服务端推送。
                </p>
                <div className="api-workbench__form">
                  <FormField name="接口命名">
                    <Segment
                      size="sm"
                      defaultValue={ruleNaming}
                      options={[
                        { label: '保持源名称', value: 'keep' },
                        { label: '目标加前缀', value: 'prefix' },
                      ]}
                      onValueChange={(v) => setRuleNaming(v as 'keep' | 'prefix')}
                    />
                  </FormField>
                  {ruleNaming === 'prefix' ? (
                    <FormField name="前缀">
                      <Input
                        size="sm"
                        value={rulePrefix}
                        onChange={(e) => setRulePrefix(e.target.value)}
                        placeholder="test_"
                        style={{ maxWidth: 200 }}
                      />
                    </FormField>
                  ) : null}
                  <FormField name="目录结构">
                    <label className="inline-flex items-center gap-2">
                      <Checkbox
                        checked={ruleMirrorFolder}
                        onCheckedChange={(v) => setRuleMirrorFolder(v === true)}
                      />
                      <span>镜像源目录/集合层级</span>
                    </label>
                  </FormField>
                </div>
              </section>
            ) : null}

            {wizardStep === 2 ? (
              <section className="api-sync-section">
                <h3 className="api-sync-section__title">预览与确认</h3>
                <dl className="api-import-confirm-grid">
                  <div>
                    <dt>源</dt>
                    <dd>{sourceDs?.name || '—'}</dd>
                  </div>
                  <div>
                    <dt>目标</dt>
                    <dd>{targetDs?.name || '—'}</dd>
                  </div>
                  <div>
                    <dt>同步范围</dt>
                    <dd>{selectionSummary}</dd>
                  </div>
                  <div>
                    <dt>冲突策略</dt>
                    <dd>{conflictLabel}</dd>
                  </div>
                  <div>
                    <dt>关联资源</dt>
                    <dd>{relatedSummary}</dd>
                  </div>
                  <div className="api-import-confirm-grid__full">
                    <dt>备注</dt>
                    <dd>{wizard.remark || '—'}</dd>
                  </div>
                </dl>
              </section>
            ) : null}

            {wizardStep === 3 ? (
              <section className="api-sync-section api-sync-done">
                <div className="api-import-result api-import-result--ok">
                  <h3 className="api-import-result__title">同步任务已提交</h3>
                  <p className="api-import-result__msg">{lastTaskSummary}</p>
                </div>
                <div ref={trendRef} className="api-sync-chart" />
              </section>
            ) : null}
          </div>

          <footer className="api-sync-foot">
            {wizardStep < 3 ? (
              <>
                <Button size="sm" variant="bordered" colors="neutral" onClick={onCancel}>
                  取消
                </Button>
                {wizardStep > 0 ? (
                  <Button size="sm" variant="bordered" colors="neutral" onClick={() => setWizardStep((s) => s - 1)}>
                    上一步
                  </Button>
                ) : null}
                <Button size="sm" colors="primary" loading={running} onClick={onNext}>
                  {wizardStep === 2 ? '确认并执行' : '下一步'}
                </Button>
              </>
            ) : (
              <>
                <Button
                  size="sm"
                  colors="primary"
                  onClick={() => {
                    setWizardStep(0)
                    updateWizard(defaultWizard())
                  }}
                >
                  再建一条任务
                </Button>
                <Button size="sm" variant="bordered" colors="neutral" onClick={() => setWizardStep(0)}>
                  查看配置
                </Button>
              </>
            )}
          </footer>
        </main>

        <aside className="api-sync-side">
          <header className="api-sync-side__head">
            <span>同步任务记录</span>
          </header>
          <div className="api-sync-records-scroll">
            {!draft.taskRecords.length ? (
              <StudioEmptyTip>暂无同步记录</StudioEmptyTip>
            ) : (
              <ul className="api-sync-records">
                {draft.taskRecords.map((r) => (
                  <li key={r.id} className="api-sync-record">
                    <div className="api-sync-record__dir">
                      {r.sourceName} → {r.targetName}
                    </div>
                    <div className="api-sync-record__meta">
                      <span>{r.createdAt}</span>
                      <Tag size="sm" bordered colors={taskStatusTag(r.status)}>
                        {r.status === 'success' ? '成功' : r.status === 'failed' ? '失败' : '进行中'}
                      </Tag>
                    </div>
                    <div className="api-sync-record__sum">{r.summary}</div>
                    <div className="api-sync-record__foot">
                      <span>{r.durationSec}s</span>
                      <span>{r.operator}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <section className="api-sync-stats">
            <header className="api-sync-stats__head">
              <span>同步统计</span>
              <Select
                size="sm"
                value={statsRange}
                items={STATS_RANGE_ITEMS}
                onValueChange={setStatsRange}
                className="w-[100px]"
              />
            </header>
            <div className="api-sync-kpis">
              <div className="api-sync-kpi">
                <span className="api-sync-kpi__label">总任务</span>
                <strong>{stats.total}</strong>
              </div>
              <div className="api-sync-kpi">
                <span className="api-sync-kpi__label">成功</span>
                <strong className="text-success">{stats.success}</strong>
              </div>
              <div className="api-sync-kpi">
                <span className="api-sync-kpi__label">失败</span>
                <strong className="text-danger">{stats.fail}</strong>
              </div>
              <div className="api-sync-kpi">
                <span className="api-sync-kpi__label">成功率</span>
                <strong>{stats.rate}%</strong>
              </div>
            </div>
            <div ref={sideTrendRef} className="api-sync-chart" />
          </section>
        </aside>
      </div>

      <Dialog
        open={dsDialogOpen}
        onOpenChange={setDsDialogOpen}
        title="新建数据源"
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button colors="primary" onClick={() => void submitNewDataSource()}>确定</Button>
          </div>
        }
      >
        <div className="api-workbench__form">
          <FormField name="名称" required>
            <Input
              value={newDs.name}
              onChange={(e) => setNewDs({ ...newDs, name: e.target.value })}
            />
          </FormField>
          <FormField name="类型">
            <Select
              size="sm"
              value={newDs.kind}
              items={DS_KIND_ITEMS}
              onValueChange={(v) => setNewDs({ ...newDs, kind: v as DataSourceKind })}
            />
          </FormField>
          <FormField name="URL">
            <Input
              value={newDs.url}
              placeholder="https://api.example.com"
              onChange={(e) => setNewDs({ ...newDs, url: e.target.value })}
            />
          </FormField>
        </div>
      </Dialog>

      <Dialog
        open={editDsOpen}
        onOpenChange={setEditDsOpen}
        title="编辑同步目标"
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button colors="primary" onClick={() => void submitEditTarget()}>保存</Button>
          </div>
        }
      >
        <div className="api-workbench__form">
          <FormField name="名称" required>
            <Input value={editDs.name} onChange={(e) => setEditDs({ ...editDs, name: e.target.value })} />
          </FormField>
          <FormField name="URL">
            <Input value={editDs.url} onChange={(e) => setEditDs({ ...editDs, url: e.target.value })} />
          </FormField>
        </div>
      </Dialog>

      <Dialog
        open={openapiImportOpen}
        onOpenChange={setOpenapiImportOpen}
        title="从 OpenAPI 地址导入"
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button colors="primary" loading={openapiImporting} onClick={() => void submitOpenapiImport()}>
              导入
            </Button>
          </div>
        }
      >
        <p className="tab-hint mb-3">
          从远程 OpenAPI/Swagger JSON 地址拉取接口定义并同步到当前项目。
        </p>
        <div className="api-workbench__form">
          <FormField name="OpenAPI 导出 URL" required>
            <Input
              placeholder="https://api.example.com/openapi.json"
              value={openapiForm.openapi_export_url}
              onChange={(e) =>
                setOpenapiForm((p) => ({ ...p, openapi_export_url: e.target.value }))
              }
            />
          </FormField>
          <FormField name="Bearer Token（可选）">
            <Input
              type="password"
              placeholder="访问受保护文档时使用"
              value={openapiForm.bearer_token}
              onChange={(e) => setOpenapiForm((p) => ({ ...p, bearer_token: e.target.value }))}
            />
          </FormField>
          <FormField name="环境名称（可选）">
            <Input
              placeholder="导入时创建或关联的环境名"
              value={openapiForm.environment_name}
              onChange={(e) =>
                setOpenapiForm((p) => ({ ...p, environment_name: e.target.value }))
              }
            />
          </FormField>
        </div>
      </Dialog>
    </div>
  )
}
