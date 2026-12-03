import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoInvokeAPI, ApiAutoProjectAPI } from '@/api/apitest'

import { IconChevronDown, IconEye, IconEyeOff, IconTrash } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import Switch from '@ntestercui/Switch'
import { Popover } from '@ntestercui/Popover'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { ToolbarButton } from '@/components/core/toolbar'
import { useUserStore } from '@/store/useUserStore'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import {
  appendChangeLog,
  defaultMetaForKey,
  GLOBAL_PARAM_GROUPS,
  groupLabel,
  loadGlobalParamDraft,
  maskValue,
  paramTypeLabel,
  paramTypeTagColor,
  saveGlobalParamDraft,
  seedGlobalVariables,
  seedMetaByKey,
  type GlobalParamDraftStore,
  type GlobalParamGroupKey,
  type GlobalParamMeta,
  type GlobalParamType,
} from '../../utils/useApiGlobalParamDraft'
import { AsideSearch, StudioSubTabs, StudioTree, type StudioTreeNodeBase } from './studio'

interface GlobalParamRow {
  key: string
  name: string
  value: string
  type: GlobalParamType
  groupKey: GlobalParamGroupKey
  category: 'system' | 'business'
  description: string
  refCount: number
  sensitive: boolean
  updatedAt: string
}

interface ParamTreeNode extends StudioTreeNodeBase {
  label: string
  count: number
}

const TYPE_FILTER_ITEMS = ['string', 'number', 'boolean', 'json', 'secret'].map((t) => ({
  id: t,
  label: t,
  value: t,
}))

const TYPE_EDIT_ITEMS = TYPE_FILTER_ITEMS

const GROUP_EDIT_ITEMS = GLOBAL_PARAM_GROUPS.map((g) => ({
  id: g.key,
  label: g.label,
  value: g.key,
}))

function unwrapBundle(res: unknown): {
  variables: { key: string; value: string }[]
  settings: Record<string, unknown>
} {
  const root = (res as { data?: unknown })?.data ?? res
  const obj = (root && typeof root === 'object' ? root : {}) as {
    variables?: unknown
    settings?: Record<string, unknown>
  }
  const vars = Array.isArray(obj.variables)
    ? (obj.variables as Array<{ key?: string; value?: unknown }>).map((v) => ({
        key: String(v.key || ''),
        value: String(v.value ?? ''),
      }))
    : []
  return {
    variables: vars.filter((v) => v.key),
    settings: obj.settings && typeof obj.settings === 'object' ? obj.settings : {},
  }
}

function unwrapToken(res: unknown): string {
  const root = res as { data?: { invoke_token?: string }; invoke_token?: string }
  return String(root?.data?.invoke_token || root?.invoke_token || '')
}

function buildParamRow(
  kv: { key: string; value: string },
  metaByKey: Record<string, GlobalParamMeta>,
): GlobalParamRow {
  const hit = metaByKey[kv.key]
  const m = hit ? { ...defaultMetaForKey(kv.key, kv.value), ...hit } : defaultMetaForKey(kv.key, kv.value)
  const g = GLOBAL_PARAM_GROUPS.find((x) => x.key === m.groupKey)
  return {
    key: kv.key,
    name: m.name || kv.key,
    value: String(kv.value ?? ''),
    type: m.type,
    groupKey: m.groupKey,
    category: g?.category || m.category,
    description: m.description,
    refCount: m.refCount,
    sensitive: m.sensitive || m.type === 'secret',
    updatedAt: m.updatedAt,
  }
}

export function GlobalParamsPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [mainTab, setMainTab] = useState('list')
  const [treeSearch, setTreeSearch] = useState('')
  const [tableSearch, setTableSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [currentTreeKey, setCurrentTreeKey] = useState('all')
  const [listPage, setListPage] = useState({ current: 1, pageSize: 20 })
  const [paramRows, setParamRows] = useState<GlobalParamRow[]>([])
  const [selectedKeys, setSelectedKeys] = useState<string[]>([])
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(new Set())
  const [draftStore, setDraftStore] = useState<GlobalParamDraftStore>(() =>
    loadGlobalParamDraft(projectId),
  )
  const [invokeToken, setInvokeToken] = useState('')
  const [editOpen, setEditOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [editForm, setEditForm] = useState({
    isNew: true,
    name: '',
    key: '',
    value: '',
    type: 'string' as GlobalParamType,
    groupKey: 'sys-basic' as GlobalParamGroupKey,
    description: '',
    sensitive: false,
  })

  const userInfo = useUserStore((s) => s.userInfo)
  const currentUserName = useMemo(
    () => String(userInfo?.nickname || userInfo?.name || userInfo?.username || '当前用户'),
    [userInfo],
  )

  const appendOpLog = useCallback(
    (store: GlobalParamDraftStore, action: string, detail: string) => {
      appendChangeLog(store, action, detail, currentUserName)
    },
    [currentUserName],
  )

  const rowFromKv = useCallback(
    (kv: { key: string; value: string }) => buildParamRow(kv, draftStore.metaByKey),
    [draftStore.metaByKey],
  )

  const persistDraftStore = useCallback(
    (store: GlobalParamDraftStore) => {
      setDraftStore(store)
      saveGlobalParamDraft(projectId, store)
    },
    [projectId],
  )

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await ApiAutoProjectAPI.getGlobalBundle(projectId)
      const bundle = unwrapBundle(res)
      setInvokeToken(String(bundle.settings?.invoke_token || ''))
      let vars = bundle.variables
      let store = loadGlobalParamDraft(projectId)
      if (!vars.length) {
        vars = seedGlobalVariables()
        if (!Object.keys(store.metaByKey).length) {
          store = { metaByKey: seedMetaByKey(), changeLog: [] }
        }
      }
      setDraftStore(store)
      saveGlobalParamDraft(projectId, store)
      setParamRows(vars.map((kv) => buildParamRow(kv, store.metaByKey)))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载失败')
      setParamRows([])
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void load()
  }, [load, reloadToken])

  const filteredRows = useMemo(() => {
    let rows = paramRows
    if (currentTreeKey === 'system') rows = rows.filter((r) => r.category === 'system')
    else if (currentTreeKey === 'business') rows = rows.filter((r) => r.category === 'business')
    else if (currentTreeKey.startsWith('grp-')) {
      const gk = currentTreeKey.replace('grp-', '') as GlobalParamGroupKey
      rows = rows.filter((r) => r.groupKey === gk)
    }
    const q = treeSearch.trim().toLowerCase() || tableSearch.trim().toLowerCase()
    if (q) {
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.key.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.value.toLowerCase().includes(q),
      )
    }
    if (typeFilter && typeFilter !== 'all') rows = rows.filter((r) => r.type === typeFilter)
    return rows
  }, [paramRows, currentTreeKey, treeSearch, tableSearch, typeFilter])

  const pagedRows = useMemo(() => {
    const start = (listPage.current - 1) * listPage.pageSize
    return filteredRows.slice(start, start + listPage.pageSize)
  }, [filteredRows, listPage])

  const currentPageRowKeys = useMemo(() => pagedRows.map((r) => r.key), [pagedRows])

  const paramTree = useMemo((): ParamTreeNode[] => {
    const all = paramRows.length
    const system = paramRows.filter((r) => r.category === 'system').length
    const business = paramRows.filter((r) => r.category === 'business').length
    const countIn = (gk: GlobalParamGroupKey) => paramRows.filter((r) => r.groupKey === gk).length
    const systemChildren = GLOBAL_PARAM_GROUPS.filter((g) => g.parent === 'system').map((g) => ({
      key: `grp-${g.key}`,
      label: g.label,
      count: countIn(g.key),
    }))
    const bizChildren = GLOBAL_PARAM_GROUPS.filter((g) => g.parent === 'business').map((g) => ({
      key: `grp-${g.key}`,
      label: g.label,
      count: countIn(g.key),
    }))
    return [
      { key: 'all', label: '全部参数', count: all },
      { key: 'system', label: '系统预设', count: system, children: systemChildren },
      { key: 'business', label: '业务参数', count: business, children: bizChildren },
    ]
  }, [paramRows])

  const kpiCards = useMemo(() => {
    const system = paramRows.filter((r) => r.category === 'system').length
    const business = paramRows.filter((r) => r.category === 'business').length
    const refs = paramRows.reduce((s, r) => s + r.refCount, 0)
    const last = paramRows.map((r) => r.updatedAt).sort().pop() || '—'
    return [
      { label: '全部参数', value: String(paramRows.length) },
      { label: '系统预设', value: String(system) },
      { label: '业务参数', value: String(business) },
      { label: '引用次数(总计)', value: String(refs) },
      { label: '最近更新', value: last },
    ]
  }, [paramRows])

  const persistVariables = async (
    rows: GlobalParamRow[],
    options?: { logAction?: string; logDetail?: string; successMessage?: string },
  ) => {
    setSaving(true)
    try {
      const variables = rows.map((r) => ({ key: r.key, value: r.value }))
      const bundle = unwrapBundle(await ApiAutoProjectAPI.getGlobalBundle(projectId))
      const settings = { ...bundle.settings }
      if (invokeToken) settings.invoke_token = invokeToken
      await ApiAutoProjectAPI.putGlobalBundle(projectId, { variables, texts: [], settings })
      if (options?.logAction) {
        const store = { ...draftStore }
        appendOpLog(store, options.logAction, options.logDetail || options.logAction)
        persistDraftStore(store)
      }
      toast.success(options?.successMessage || '已保存')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const saveAll = async () => {
    await persistVariables(paramRows, {
      logAction: '保存',
      logDetail: `保存 ${paramRows.length} 个全局参数`,
    })
  }

  const openEditDialog = (row?: GlobalParamRow) => {
    if (row) {
      setEditForm({
        isNew: false,
        name: row.name,
        key: row.key,
        value: row.value,
        type: row.type,
        groupKey: row.groupKey,
        description: row.description,
        sensitive: row.sensitive,
      })
    } else {
      setEditForm({
        isNew: true,
        name: '',
        key: '',
        value: '',
        type: 'string',
        groupKey: 'sys-basic',
        description: '',
        sensitive: false,
      })
    }
    setEditOpen(true)
  }

  const confirmEdit = () => {
    if (!editForm.key.trim()) {
      toast.error('请填写 Key')
      return
    }
    const meta: GlobalParamMeta = {
      ...defaultMetaForKey(editForm.key, editForm.value),
      name: editForm.name || editForm.key,
      groupKey: editForm.groupKey,
      type: editForm.type,
      description: editForm.description,
      sensitive: editForm.sensitive,
      updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
    }
    const store = { ...draftStore, metaByKey: { ...draftStore.metaByKey, [editForm.key]: meta } }
    const row = rowFromKv({ key: editForm.key, value: editForm.value })
    setParamRows((prev) => {
      if (editForm.isNew) return [...prev, row]
      const idx = prev.findIndex((r) => r.key === editForm.key)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = row
        return next
      }
      return [...prev, row]
    })
    appendOpLog(store, editForm.isNew ? '新建' : '编辑', editForm.key)
    persistDraftStore(store)
    setEditOpen(false)
    toast.success(editForm.isNew ? `已新建参数「${editForm.key}」，请点击保存同步到服务端` : `已更新参数「${editForm.key}」，请点击保存同步到服务端`)
  }

  const confirmImport = async () => {
    const text = importText.trim()
    if (!text) {
      toast.error('请粘贴 JSON')
      return
    }
    try {
      const parsed = JSON.parse(text) as unknown
      const rows = Array.isArray(parsed) ? parsed : (parsed as { variables?: unknown[] })?.variables
      if (!Array.isArray(rows) || !rows.length) {
        toast.error('JSON 需为参数数组或 { variables: [...] }')
        return
      }
      const store = { ...draftStore, metaByKey: { ...draftStore.metaByKey } }
      const nextRows: GlobalParamRow[] = []
      for (const item of rows) {
        const row = item as {
          key?: string
          name?: string
          value?: unknown
          type?: GlobalParamType
          groupKey?: GlobalParamGroupKey
          description?: string
          sensitive?: boolean
        }
        const key = String(row.key || '').trim()
        if (!key) continue
        const value = String(row.value ?? '')
        const meta: GlobalParamMeta = {
          ...defaultMetaForKey(key, value),
          name: row.name || key,
          groupKey: row.groupKey || defaultMetaForKey(key, value).groupKey,
          type: row.type || defaultMetaForKey(key, value).type,
          description: row.description || '',
          sensitive: row.sensitive ?? defaultMetaForKey(key, value).sensitive,
          updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
        }
        store.metaByKey[key] = meta
        nextRows.push(rowFromKv({ key, value }))
      }
      setParamRows(nextRows)
      appendOpLog(store, '导入', `导入 ${nextRows.length} 个参数`)
      persistDraftStore(store)
      await persistVariables(nextRows, {
        successMessage: `已导入 ${nextRows.length} 个参数`,
      })
      setImportOpen(false)
      setImportText('')
    } catch {
      toast.error('JSON 解析失败')
    }
  }

  const removeRow = (row: GlobalParamRow) => {
    confirm({
      title: '删除参数',
      content: `确认删除「${row.name}」？`,
      onOk: () => {
        setParamRows((prev) => prev.filter((r) => r.key !== row.key))
        const store = { ...draftStore }
        delete store.metaByKey[row.key]
        appendOpLog(store, '删除', row.key)
        persistDraftStore(store)
        toast.success(`已删除参数「${row.name}」，请点击保存同步到服务端`)
      },
    })
  }

  const cloneRow = (row: GlobalParamRow) => {
    const newKey = `${row.key}_copy`
    setEditForm({
      isNew: true,
      name: `${row.name} 副本`,
      key: newKey,
      value: row.value,
      type: row.type,
      groupKey: row.groupKey,
      description: row.description,
      sensitive: row.sensitive,
    })
    setEditOpen(true)
    toast.success('已复制参数，请在弹窗中确认后保存')
  }

  const toggleReveal = useCallback((key: string) => {
    setRevealedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const batchRemove = () => {
    if (!selectedKeys.length) return
    confirm({
      title: '批量删除',
      content: `确认删除选中的 ${selectedKeys.length} 个参数？`,
      onOk: () => {
        setParamRows((prev) => prev.filter((r) => !selectedKeys.includes(r.key)))
        const store = { ...draftStore, metaByKey: { ...draftStore.metaByKey } }
        for (const key of selectedKeys) delete store.metaByKey[key]
        appendOpLog(store, '批量删除', `${selectedKeys.length} 个参数`)
        persistDraftStore(store)
        setSelectedKeys([])
        toast.success(`已删除 ${selectedKeys.length} 个参数，请点击保存同步到服务端`)
      },
    })
  }

  const rotateToken = async () => {
    try {
      const res = await ApiAutoInvokeAPI.rotateToken(projectId)
      setInvokeToken(unwrapToken(res))
      toast.success('已生成 Invoke Token')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '生成失败')
    }
  }

  const paramListColumns = useMemo<DataColumn<GlobalParamRow>[]>(
    () => [
      { title: '参数名', dataIndex: 'name', ellipsis: true },
      { title: 'Key', dataIndex: 'key', width: 120, ellipsis: true },
      {
        title: '类型',
        dataIndex: 'type',
        width: 88,
        render: (t: GlobalParamType) => (
          <Tag size="sm" bordered colors={paramTypeTagColor(t)}>
            {paramTypeLabel(t)}
          </Tag>
        ),
      },
      {
        title: '当前值',
        dataIndex: 'value',
        ellipsis: true,
        render: (_: string, row: GlobalParamRow) => (
          <span className="api-global-value-cell">
            <span className="min-w-0 truncate">{maskValue(row, revealedKeys.has(row.key))}</span>
            {row.type === 'secret' ? (
              <Button
                size="sm"
                variant="light"
                colors="neutral"
                className="api-global-eye"
                onClick={() => toggleReveal(row.key)}
              >
                {revealedKeys.has(row.key) ? <IconEyeOff size={14} /> : <IconEye size={14} />}
              </Button>
            ) : null}
          </span>
        ),
      },
      {
        title: '所属分组',
        dataIndex: 'groupKey',
        width: 100,
        render: (gk: GlobalParamGroupKey) => groupLabel(gk),
      },
      { title: '引用次数', dataIndex: 'refCount', width: 88 },
      {
        title: '更新时间',
        dataIndex: 'updatedAt',
        width: 168,
        render: (v: string) => <span className="api-auto-time-cell api-global-time-cell">{v}</span>,
      },
      {
        ...buildOpColumn(160),
        render: (_: unknown, row: GlobalParamRow) =>
          buildRowActions(row, [
            { key: 'edit', label: '编辑', onClick: () => openEditDialog(row) },
            { key: 'copy', label: '复制', onClick: () => cloneRow(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => removeRow(row) },
          ]),
      },
    ],
    [revealedKeys, toggleReveal],
  )

  const logColumns = useMemo<DataColumn<(typeof draftStore.changeLog)[number]>[]>(
    () => [
      {
        title: '时间',
        dataIndex: 'time',
        width: 168,
        render: (v: string) => <span className="api-auto-time-cell api-global-time-cell">{v}</span>,
      },
      { title: '操作', dataIndex: 'action', width: 100 },
      { title: '详情', dataIndex: 'detail', ellipsis: true },
      { title: '操作人', dataIndex: 'operator', width: 100 },
    ],
    [],
  )

  return (
    <div className="api-global-page art-full-height">
      <div className="api-global-workbench">
        <aside className="studio-aside api-global-aside">
          <div className="api-global-aside__head">
            <span className="api-global-aside__title">全局参数</span>
            <ToolbarButton action="create" onClick={() => openEditDialog()}>
              + 新建参数
            </ToolbarButton>
          </div>
          <div className="aside-toolbar">
            <AsideSearch value={treeSearch} onChange={setTreeSearch} placeholder="搜索参数名/描述" />
          </div>
          <div className="api-global-tree-scroll">
            <StudioTree
              nodes={paramTree}
              selectedKey={currentTreeKey}
              onSelect={(node) => {
                setCurrentTreeKey(node.key)
                setListPage((p) => ({ ...p, current: 1 }))
              }}
              renderNode={(node) => (
                <span className="api-global-tree-node">
                  <span>{node.label}</span>
                  <span className="api-global-tree-node__cnt">{node.count}</span>
                </span>
              )}
            />
          </div>
          <div className="api-global-aside__foot">
            <span className="api-global-bin">
              <IconTrash size={14} /> 回收站
            </span>
          </div>
          <div className="api-global-token-panel">
            <div className="api-global-token-panel__title">CI Invoke Token</div>
            <Input size="sm" readOnly value={invokeToken || '未配置'} />
            <ToolbarButton action="action" className="mt-2 w-full" onClick={() => void rotateToken()}>
              轮换 Token
            </ToolbarButton>
            <p className="tab-hint api-global-token-panel__hint">
              执行接口：GET /apitest/invoke?project_id={projectId}&amp;token=…&amp;opt=runrequest&amp;target_id=&#123;request_id&#125;
            </p>
            <p className="tab-hint api-global-token-panel__hint">
              执行集合：opt=runcollection&amp;target_id=&#123;collection_id&#125;；用例：opt=runtestcase&amp;target_id=&#123;case_id&#125;
            </p>
            <p className="tab-hint api-global-token-panel__hint">
              查询进度：opt=runstatus&amp;target_id=&#123;run_log_id&#125;
            </p>
          </div>
        </aside>

        <main className="api-global-main">
          <header className="api-global-main__head">
            <div>
              <h2 className="api-global-main__title">全局参数</h2>
              <p className="api-global-main__desc">
                全局参数可在接口调试、接口用例、环境配置等场景中引用，修改后保存立即生效
              </p>
            </div>
            <div className="api-global-main__actions">
              <Popover
                trigger={
                  <ToolbarButton action="neutral">
                    批量操作
                    <IconChevronDown size={14} className="ml-1 inline" />
                  </ToolbarButton>
                }
              >
                <div className="tree-node-menu">
                  <button type="button" onClick={() => setSelectedKeys(currentPageRowKeys)}>
                    全选当前页
                  </button>
                  <button type="button" disabled={!selectedKeys.length} onClick={() => setSelectedKeys([])}>
                    取消选择
                  </button>
                  <button type="button" className="is-danger" disabled={!selectedKeys.length} onClick={batchRemove}>
                    批量删除
                  </button>
                </div>
              </Popover>
              <ToolbarButton action="import" onClick={() => setImportOpen(true)}>
                导入参数
              </ToolbarButton>
              <ToolbarButton
                action="export"
                onClick={() => {
                  void navigator.clipboard.writeText(JSON.stringify(paramRows, null, 2))
                  toast.success('已复制参数 JSON')
                }}
              >
                导出参数
              </ToolbarButton>
              <ToolbarButton action="create" loading={saving} onClick={() => void saveAll()}>
                保存
              </ToolbarButton>
            </div>
          </header>

          <StudioSubTabs
            className="api-global-tabs studio-sub-tabs"
            tabClassName="studio-sub-tab api-global-tab"
            items={[
              { key: 'list', label: '参数列表' },
              { key: 'log', label: '修改记录' },
            ]}
            active={mainTab}
            onChange={setMainTab}
          />

          {mainTab === 'list' ? (
            <div className="api-global-tab-body">
              <div className="api-global-list-panel">
                <div className="api-global-kpis">
                  {kpiCards.map((k) => (
                    <div key={k.label} className="api-global-kpi">
                      <span className="api-global-kpi__label">{k.label}</span>
                      <span className="api-global-kpi__val" title={k.value}>
                        {k.value}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="api-global-filters">
                  <Input
                    size="sm"
                    className="api-global-filters__kw"
                    placeholder="搜索参数名/Key/描述"
                    value={tableSearch}
                    onChange={(e) => setTableSearch(e.target.value)}
                  />
                  <Select
                    placeholder="全部类型"
                    value={typeFilter}
                    onValueChange={setTypeFilter}
                    items={[{ id: 'all', label: '全部类型', value: 'all' }, ...TYPE_FILTER_ITEMS]}
                    className="w-[120px]"
                  />
                </div>
                <div className="api-workbench-table-host">
                  <AppTable
                    rowKey="key"
                    loading={loading}
                    columns={paramListColumns}
                    dataSource={pagedRows}
                    selectedRowKeys={selectedKeys}
                    onSelectedRowKeysChange={(keys) => setSelectedKeys(keys as string[])}
                    pagination={{
                      current: listPage.current,
                      pageSize: listPage.pageSize,
                      total: filteredRows.length,
                    }}
                    onPageChange={({ current, pageSize }) => setListPage({ current, pageSize })}
                    scroll={{ x: 1000 }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="api-global-tab-body">
              <div className="api-workbench-table-host">
                <AppTable
                  rowKey="id"
                  columns={logColumns}
                  dataSource={draftStore.changeLog}
                  pagination={
                    draftStore.changeLog.length > 20
                      ? { current: 1, pageSize: 20, total: draftStore.changeLog.length }
                      : false
                  }
                  scroll={{ x: 720 }}
                />
              </div>
            </div>
          )}
        </main>
      </div>

      <Dialog
        open={editOpen}
        onOpenChange={setEditOpen}
        title={editForm.isNew ? '新建参数' : '编辑参数'}
        size="md"
        className="api-global-param-dialog"
        footer={
          <div className="flex justify-end gap-3 border-t border-line px-3.5 py-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" onClick={confirmEdit}>
              确定
            </Button>
          </div>
        }
      >
        <div className="api-workbench__form api-global-param-form">
          <FormField name="参数名" required>
            <Input
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              maxLength={64}
            />
          </FormField>
          <FormField name="Key" required>
            <Input
              value={editForm.key}
              disabled={!editForm.isNew}
              onChange={(e) => setEditForm({ ...editForm, key: e.target.value })}
              maxLength={64}
            />
          </FormField>
          <FormField name="类型">
            <Select
              value={editForm.type}
              onValueChange={(v) => setEditForm({ ...editForm, type: v as GlobalParamType })}
              items={TYPE_EDIT_ITEMS}
              className="w-full"
            />
          </FormField>
          <FormField name="当前值">
            <Textarea
              rows={3}
              value={editForm.value}
              onChange={(e) => setEditForm({ ...editForm, value: e.target.value })}
            />
          </FormField>
          <FormField name="所属分组">
            <Select
              value={editForm.groupKey}
              onValueChange={(v) => setEditForm({ ...editForm, groupKey: v as GlobalParamGroupKey })}
              items={GROUP_EDIT_ITEMS}
              className="w-full"
            />
          </FormField>
          <FormField name="描述">
            <Textarea
              rows={2}
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
            />
          </FormField>
          <FormField name="敏感字段">
            <Switch
              checked={editForm.sensitive}
              onCheckedChange={(v) => setEditForm({ ...editForm, sensitive: !!v })}
            />
          </FormField>
        </div>
      </Dialog>

      <Dialog
        open={importOpen}
        onOpenChange={setImportOpen}
        title="导入全局参数"
        size="md"
        className="api-global-param-dialog"
        footer={
          <div className="flex justify-end gap-3 border-t border-line px-3.5 py-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" onClick={() => void confirmImport()}>
              导入
            </Button>
          </div>
        }
      >
        <p className="tab-hint mb-2">
          支持参数数组 JSON，或 global-bundle 格式 &#123; &quot;variables&quot;: [...] &#125;
        </p>
        <JsonCodeEditor
          minHeight={280}
          value={importText}
          onChange={setImportText}
        />
      </Dialog>
    </div>
  )
}
