import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoExternalServiceAPI, ApiAutoToolAPI } from '@/api/apitest'

import { IconArrowLeft, IconCopy } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import CodeEditor, { guessCodeLanguage } from '@/components/core/editors/CodeEditor'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Checkbox } from '@ntestercui/Checkbox'
import Switch from '@ntestercui/Switch'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import TablePagination from '@/components/core/tables/TablePagination'
import { useUserStore } from '@/store/useUserStore'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { unwrapArray } from '../../utils'
import { evaluateAssertRules, runEncScript, type AssertCheckResult } from '../../utils/encAssertUtils'
import {
  buildFullUrl,
  syncPathVarsFromPath,
  type PathVarRow,
} from '../../utils/externalPathUtils'
import { HTTP_METHODS_ALL } from '../../utils/httpMethodCatalog'
import {
  defaultAssertRules,
  emptyExternalDraft,
  externalRowFromBackend,
  externalRowToPayload,
  loadExternalDraft,
  newExternalHistoryId,
  newExternalServiceId,
  saveExternalDraft,
  serviceTypeLabel,
  type ApiExternalDraft,
  type ExternalAssertRule,
  type ExternalCallRecord,
  type ExternalServiceRow,
  type ExternalServiceType,
} from '../../utils/useApiExternalDraft'
import { AsideSearch, StudioEmptyTip, StudioSubTabs } from './studio'

const HTTP_METHODS_COMMON = HTTP_METHODS_ALL.slice(0, 8)
const LIST_PAGE_SIZE = 8

const PARAM_TYPE_ITEMS = [
  'string',
  'integer',
  'number',
  'boolean',
  'array',
  'object',
].map((t) => ({ id: t, label: t, value: t }))

const RES_BODY_TABS = [
  { key: 'body', label: '响应体' },
  { key: 'headers', label: '响应头' },
  { key: 'actual', label: '实际请求' },
]

const RESULT_TABS = [
  { key: 'response', label: '响应结果' },
  { key: 'example', label: '请求示例' },
  { key: 'history', label: '调用历史' },
]

const SERVICE_TYPE_ITEMS = [
  { id: 'http', label: 'HTTP', value: 'http' },
  { id: 'dubbo', label: 'Dubbo', value: 'dubbo' },
  { id: 'database', label: '数据库', value: 'database' },
  { id: 'other', label: '其他', value: 'other' },
]

const AUTH_TYPE_ITEMS = [
  { id: 'none', label: '无认证', value: 'none' },
  { id: 'bearer', label: 'Bearer Token', value: 'bearer' },
  { id: 'basic', label: 'Basic Auth', value: 'basic' },
  { id: 'apikey', label: 'API Key', value: 'apikey' },
]

const ASSERT_KIND_ITEMS = [
  { id: 'status', label: '状态码', value: 'status' },
  { id: 'jsonpath_eq', label: 'JSONPath 等于', value: 'jsonpath_eq' },
  { id: 'jsonpath_exists', label: 'JSONPath 存在', value: 'jsonpath_exists' },
]

function unwrapApiRecord(res: unknown): Record<string, unknown> {
  const root = res as { data?: Record<string, unknown> }
  if (root?.data && typeof root.data === 'object' && !Array.isArray(root.data)) return root.data
  if (res && typeof res === 'object' && !Array.isArray(res)) return res as Record<string, unknown>
  return {}
}

function serviceIcon(t: ExternalServiceType) {
  if (t === 'database') return '🗄'
  if (t === 'dubbo') return '⚡'
  if (t === 'other') return '📁'
  return '🔗'
}

function emptyParamRow(withEnabled = false): PathVarRow {
  return {
    key: '',
    type: 'string',
    value: '',
    description: '',
    ...(withEnabled ? { enabled: true } : {}),
  }
}

function ParamTable({
  rows,
  showEnabled,
  onChange,
}: {
  rows: PathVarRow[]
  showEnabled?: boolean
  onChange: (rows: PathVarRow[]) => void
}) {
  const columns = useMemo<DataColumn<PathVarRow>[]>(() => {
    const cols: DataColumn<PathVarRow>[] = []
    if (showEnabled) {
      cols.push({
        title: '',
        width: 44,
        align: 'center',
        render: (_: unknown, row: PathVarRow, index: number) => (
          <Checkbox
            checked={row.enabled !== false}
            onCheckedChange={(v) => {
              const next = [...rows]
              next[index] = { ...row, enabled: v === true }
              onChange(next)
            }}
          />
        ),
      })
    }
    cols.push(
      {
        title: '名称',
        dataIndex: 'key',
        width: 120,
        render: (v: string, row: PathVarRow, index: number) => (
          <Input
            size="sm"
            value={v}
            onChange={(e) => {
              const next = [...rows]
              next[index] = { ...row, key: e.target.value }
              onChange(next)
            }}
          />
        ),
      },
      {
        title: '类型',
        dataIndex: 'type',
        width: 110,
        render: (v: string, row: PathVarRow, index: number) => (
          <Select
            size="sm"
            value={v || 'string'}
            items={PARAM_TYPE_ITEMS}
            onValueChange={(type) => {
              const next = [...rows]
              next[index] = { ...row, type }
              onChange(next)
            }}
          />
        ),
      },
      {
        title: '值',
        dataIndex: 'value',
        width: 140,
        render: (v: string, row: PathVarRow, index: number) => (
          <Input
            size="sm"
            value={v}
            onChange={(e) => {
              const next = [...rows]
              next[index] = { ...row, value: e.target.value }
              onChange(next)
            }}
          />
        ),
      },
      {
        title: '描述',
        dataIndex: 'description',
        render: (v: string, row: PathVarRow, index: number) => (
          <Input
            size="sm"
            value={v}
            onChange={(e) => {
              const next = [...rows]
              next[index] = { ...row, description: e.target.value }
              onChange(next)
            }}
          />
        ),
      },
      {
        title: '操作',
        width: 56,
        align: 'center',
        render: (_: unknown, __: PathVarRow, index: number) => (
          <Button
            size="sm"
            variant="light"
            colors="danger"
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
          >
            删除
          </Button>
        ),
      },
    )
    return cols
  }, [rows, showEnabled, onChange])

  return (
    <div className="api-ext-param-table">
      <AppTable
        rowKey="_rowId"
        dataSource={rows.map((row, index) => ({ ...row, _rowId: `${row.key || 'row'}-${index}` }))}
        columns={columns}
        pagination={false}
        scroll={{ x: 720 }}
      />
      <Button
        size="sm"
        variant="bordered"
        colors="neutral"
        className="mt-2"
        onClick={() => onChange([...rows, emptyParamRow(!!showEnabled)])}
      >
        + 添加
      </Button>
    </div>
  )
}

export function ExternalServicePanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const userName = useUserStore((s) => s.userInfo?.userName || s.userInfo?.nickName || '当前用户')
  const [listSearch, setListSearch] = useState('')
  const [listType, setListType] = useState<'all' | ExternalServiceType>('all')
  const [listPage, setListPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [reqTab, setReqTab] = useState('config')
  const [resultTab, setResultTab] = useState('response')
  const [resBodyTab, setResBodyTab] = useState('body')
  const [saving, setSaving] = useState(false)
  const [sending, setSending] = useState(false)
  const [lastResponse, setLastResponse] = useState<Record<string, unknown> | null>(null)
  const [lastMeta, setLastMeta] = useState({
    status: '',
    ms: 0,
    size: '',
    at: '',
    ok: false,
  })
  const [assertResults, setAssertResults] = useState<AssertCheckResult[]>([])
  const [newOpen, setNewOpen] = useState(false)
  const [newForm, setNewForm] = useState<{
    name: string
    serviceType: ExternalServiceType
    baseUrl: string
  }>({
    name: '',
    serviceType: 'http',
    baseUrl: 'https://api.example.com',
  })
  const [draft, setDraft] = useState<ApiExternalDraft>(() => loadExternalDraft(projectId))
  const [listLoading, setListLoading] = useState(false)

  const services = draft.services
  const current = services.find((s) => s.id === selectedId) ?? null

  const filteredList = useMemo(() => {
    let rows = services
    if (listType !== 'all') rows = rows.filter((s) => s.serviceType === listType)
    const q = listSearch.trim().toLowerCase()
    if (q) {
      rows = rows.filter(
        (s) => s.name.toLowerCase().includes(q) || s.baseUrl.toLowerCase().includes(q),
      )
    }
    return rows
  }, [services, listType, listSearch])

  const typeTabs = [
    { key: 'all' as const, label: '全部', count: services.length },
    {
      key: 'http' as const,
      label: 'HTTP',
      count: services.filter((s) => s.serviceType === 'http').length,
    },
    {
      key: 'dubbo' as const,
      label: 'Dubbo',
      count: services.filter((s) => s.serviceType === 'dubbo').length,
    },
    {
      key: 'database' as const,
      label: '数据库',
      count: services.filter((s) => s.serviceType === 'database').length,
    },
    {
      key: 'other' as const,
      label: '其他',
      count: services.filter((s) => s.serviceType === 'other').length,
    },
  ]

  const pagedList = useMemo(() => {
    const start = (listPage - 1) * LIST_PAGE_SIZE
    return filteredList.slice(start, start + LIST_PAGE_SIZE)
  }, [filteredList, listPage])

  const reqTabs = useMemo(() => {
    if (!current) return []
    const headerCount = current.headers.filter((h) => h.key).length
    const queryCount = current.queryParams.filter((q) => q.key).length
    return [
      { key: 'config', label: '请求配置' },
      { key: 'headers', label: `请求头 (${headerCount})` },
      { key: 'query', label: `请求参数 (${queryCount})` },
      { key: 'auth', label: '认证配置' },
      { key: 'prescript', label: '前置脚本' },
      { key: 'postscript', label: '后置脚本' },
      { key: 'assert', label: '断言' },
    ]
  }, [current])

  const responseText = useMemo(() => {
    if (!lastResponse) return '点击「发送请求」查看响应'
    if (resBodyTab === 'headers') return JSON.stringify(lastResponse.headers ?? {}, null, 2)
    if (resBodyTab === 'actual') return JSON.stringify(lastResponse.request ?? lastResponse, null, 2)
    const body = lastResponse.body ?? lastResponse.response_body ?? lastResponse
    return typeof body === 'string' ? body : JSON.stringify(body, null, 2)
  }, [lastResponse, resBodyTab])

  const requestExampleText = useMemo(() => {
    if (!current) return ''
    const url = buildFullUrl(current.baseUrl, current.path, current.pathVars, current.queryParams)
    const headers = Object.fromEntries(
      current.headers
        .filter((h) => h.enabled !== false && h.key)
        .map((h) => [h.key, h.value]),
    )
    return `${current.method} ${url}\n\nHeaders:\n${JSON.stringify(headers, null, 2)}\n\nBody:\n${current.bodyText || '(empty)'}`
  }, [current])

  const historyColumns = useMemo<DataColumn<ExternalCallRecord>[]>(
    () => [
      { title: '时间', dataIndex: 'at', width: 150 },
      { title: '状态码', dataIndex: 'statusCode', width: 72 },
      { title: '耗时ms', dataIndex: 'durationMs', width: 80 },
      {
        title: '结果',
        dataIndex: 'ok',
        width: 72,
        render: (ok: boolean) => (
          <Tag size="sm" bordered colors={ok ? 'secondary' : 'danger'}>
            {ok ? '成功' : '失败'}
          </Tag>
        ),
      },
    ],
    [],
  )

  const persistLocal = useCallback(
    (next: ApiExternalDraft) => {
      setDraft(next)
      saveExternalDraft(projectId, next)
    },
    [projectId],
  )

  const loadFromBackend = useCallback(async () => {
    setListLoading(true)
    try {
      const res = await ApiAutoExternalServiceAPI.listExternalService({ project_id: projectId })
      const rows = unwrapArray<Record<string, unknown>>(res)
      if (rows.length) {
        const next = { services: rows.map((r) => externalRowFromBackend(r)) }
        persistLocal(next)
        setSelectedId((prev) => {
          if (prev && next.services.some((s) => s.id === prev)) return prev
          return next.services[0]?.id ?? null
        })
      } else {
        persistLocal(emptyExternalDraft())
        setSelectedId(null)
      }
    } catch {
      persistLocal(emptyExternalDraft())
      setSelectedId(null)
    } finally {
      setListLoading(false)
    }
  }, [persistLocal, projectId])

  const saveCurrentToBackend = useCallback(
    async (row = current) => {
      if (!row) return row
      const payload = externalRowToPayload(row, projectId)
      let backendId = row.backendId
      if (backendId) {
        await ApiAutoExternalServiceAPI.updateExternalService(backendId, payload)
      } else {
        const res = unwrapApiRecord(await ApiAutoExternalServiceAPI.createExternalService(payload))
        backendId = Number(res.id)
      }
      const saved = { ...row, backendId }
      const next = { services: draft.services.map((s) => (s.id === row.id ? saved : s)) }
      persistLocal(next)
      return saved
    },
    [current, draft.services, persistLocal, projectId],
  )

  const updateCurrent = useCallback(
    (patch: Partial<ExternalServiceRow>) => {
      if (!current) return
      const next = {
        ...draft,
        services: draft.services.map((s) =>
          s.id === current.id ? { ...s, ...patch } : s,
        ),
      }
      persistLocal(next)
    },
    [current, draft, persistLocal],
  )

  const duplicateService = useCallback(() => {
    if (!current) return
    const copy = JSON.parse(JSON.stringify(current)) as ExternalServiceRow
    copy.id = newExternalServiceId()
    copy.name = `${current.name} (副本)`
    copy.callHistory = []
    const next = { services: [copy, ...draft.services] }
    persistLocal(next)
    setSelectedId(copy.id)
    setIsNew(false)
    toast.success('已复制服务')
  }, [current, draft.services, persistLocal])

  const removeService = useCallback(() => {
    if (!current) return
    confirm({
      title: '删除外部服务',
      content: `确定删除「${current.name}」吗？此操作不可恢复。`,
      onOk: async () => {
        try {
          if (current.backendId) {
            await ApiAutoExternalServiceAPI.deleteExternalService([current.backendId])
          }
          const nextServices = draft.services.filter((s) => s.id !== current.id)
          persistLocal({ services: nextServices })
          setSelectedId(nextServices[0]?.id ?? null)
          setIsNew(false)
          toast.success('已删除')
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '删除失败')
        }
      },
    })
  }, [current, draft.services, persistLocal])

  const confirmNew = useCallback(async () => {
    const name = newForm.name.trim()
    if (!name) {
      toast.warning('请填写服务名称')
      return
    }
    const row: ExternalServiceRow = {
      id: newExternalServiceId(),
      name,
      serviceType: newForm.serviceType,
      baseUrl: newForm.baseUrl.trim() || 'https://api.example.com',
      description: '',
      tags: [],
      owner: String(userName),
      enabled: true,
      method: 'GET',
      path: '/api/v1/resource',
      pathVars: [],
      queryParams: [],
      headers: [
        {
          key: 'Content-Type',
          value: 'application/json',
          type: 'string',
          description: '',
          enabled: true,
        },
      ],
      bodyText: '',
      authType: 'none',
      extraConfigJson:
        newForm.serviceType === 'dubbo'
          ? JSON.stringify(
              {
                dubbo: {
                  mode: 'gateway_json',
                  gateway_url: newForm.baseUrl.trim() || 'http://127.0.0.1:8080/dubbo/invoke',
                  interface: 'com.example.service.DemoService',
                  method: 'hello',
                  parameterTypes: ['java.lang.String'],
                  args: ['world'],
                },
              },
              null,
              2,
            )
          : newForm.serviceType === 'database'
            ? JSON.stringify(
                { sql: { dsn: newForm.baseUrl.trim(), allow_write: false } },
                null,
                2,
              )
            : '{}',
      preScript: '',
      postScript: '',
      assertRules: defaultAssertRules(),
      callHistory: [],
    }
    persistLocal({ services: [row, ...draft.services] })
    setSelectedId(row.id)
    setIsNew(true)
    setNewOpen(false)
    try {
      const saved = await saveCurrentToBackend(row)
      if (saved?.backendId) toast.success('已创建并同步到服务端')
      else toast.success('已创建外部服务')
    } catch (error) {
      toast.warning(
        error instanceof Error ? error.message : '已创建本地草稿，同步服务端失败',
      )
    }
  }, [draft.services, newForm, persistLocal, saveCurrentToBackend, userName])

  const sendRequest = useCallback(async () => {
    if (!current) return
    if (
      current.serviceType !== 'http' &&
      current.serviceType !== 'dubbo' &&
      current.serviceType !== 'database'
    ) {
      toast.warning('当前仅支持 HTTP / Dubbo / SQL 在线调试')
      return
    }
    setSending(true)
    setAssertResults([])
    try {
      if (current.preScript?.trim()) {
        const ctx = runEncScript(current.preScript, {
          bodyText: current.bodyText,
          headers: current.headers,
        })
        if (ctx.bodyText != null && String(ctx.bodyText) !== current.bodyText) {
          updateCurrent({ bodyText: String(ctx.bodyText) })
        }
      }
      const url = buildFullUrl(current.baseUrl, current.path, current.pathVars, current.queryParams)
      const headers = current.headers
        .filter((h) => h.enabled !== false && h.key)
        .map((h) => ({ key: h.key, value: h.value }))
      const t0 = performance.now()
      let data: Record<string, unknown>
      if (current.serviceType === 'dubbo') {
        let extra_config: Record<string, unknown> = {}
        try {
          extra_config = JSON.parse(current.extraConfigJson || '{}') as Record<string, unknown>
        } catch {
          toast.error('协议配置 JSON 格式错误')
          return
        }
        const res = (await ApiAutoToolAPI.protocolPreview({
          protocol: 'dubbo',
          method: current.method || 'POST',
          url: current.baseUrl || url,
          body_text: current.bodyText || undefined,
          body_type: 'json',
          extra_config,
          timeout_sec: 30,
          verify_ssl: false,
        })) as Record<string, unknown>
        data = (res as { data?: Record<string, unknown> }).data ?? res
      } else if (current.serviceType === 'database') {
        let extra_config: Record<string, unknown> = {}
        try {
          extra_config = JSON.parse(current.extraConfigJson || '{}') as Record<string, unknown>
        } catch {
          toast.error('SQL 配置 JSON 格式错误')
          return
        }
        const sqlCfg = (extra_config.sql as Record<string, unknown>) || {}
        if (!sqlCfg.dsn && current.baseUrl) {
          extra_config = {
            sql: { ...sqlCfg, dsn: current.baseUrl, allow_write: sqlCfg.allow_write ?? false },
          }
        }
        const res = (await ApiAutoToolAPI.protocolPreview({
          protocol: 'sql',
          method: 'SQL',
          url: current.baseUrl,
          body_text: current.bodyText || 'SELECT 1',
          body_type: 'text',
          extra_config,
          timeout_sec: 30,
          verify_ssl: false,
        })) as Record<string, unknown>
        data = (res as { data?: Record<string, unknown> }).data ?? res
      } else {
        const res = (await ApiAutoToolAPI.httpPreview({
          method: current.method,
          url,
          headers,
          body_text: current.bodyText || undefined,
          timeout_sec: 30,
          verify_ssl: false,
        })) as Record<string, unknown>
        data = (res as { data?: Record<string, unknown> }).data ?? res
      }
      const sc = Number(data.status_code ?? 0)
      const ms = Math.round(performance.now() - t0)
      if (current.postScript?.trim()) {
        runEncScript(current.postScript, { response: data, statusCode: sc })
      }
      const assertCheck = await evaluateAssertRules(current.assertRules || [], data)
      setAssertResults(assertCheck.results)
      const httpOk = Boolean(data.passed ?? (sc >= 200 && sc < 300))
      const ok = httpOk && assertCheck.passed
      setLastResponse(data)
      setLastMeta({
        status: sc ? `${current.serviceType.toUpperCase()} ${sc}` : '—',
        ms,
        size: `${JSON.stringify(data).length}B`,
        at: new Date().toLocaleString('zh-CN'),
        ok,
      })
      setResultTab('response')
      const rec: ExternalCallRecord = {
        id: newExternalHistoryId(),
        at: new Date().toLocaleString('zh-CN'),
        statusCode: sc,
        durationMs: ms,
        sizeB: JSON.stringify(data).length,
        ok,
      }
      updateCurrent({ callHistory: [rec, ...current.callHistory].slice(0, 20) })
      if (ok) toast.success(`请求完成 HTTP ${sc}`)
      else toast.warning(`请求完成但断言未通过 (HTTP ${sc})`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '请求失败')
    } finally {
      setSending(false)
    }
  }, [current, updateCurrent])

  const copyResponse = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(responseText)
      toast.success('已复制')
    } catch {
      toast.error('复制失败')
    }
  }, [responseText])

  useEffect(() => {
    setDraft(loadExternalDraft(projectId))
    setSelectedId(null)
    setLastResponse(null)
    setLastMeta({ status: '', ms: 0, size: '', at: '', ok: false })
    void loadFromBackend()
  }, [projectId, reloadToken, loadFromBackend])

  useEffect(() => {
    setLastResponse(null)
    setLastMeta({ status: '', ms: 0, size: '', at: '', ok: false })
    setAssertResults([])
  }, [selectedId])

  useEffect(() => {
    setListPage(1)
  }, [listType, listSearch])

  return (
    <div className="api-ext-page art-full-height">
      <div className="api-ext-workbench">
        <aside className="studio-aside api-ext-aside">
          <div className="api-ext-aside__head">
            <span>外部服务列表</span>
            <Button size="sm" colors="primary" onClick={() => setNewOpen(true)}>
              + 新建服务
            </Button>
          </div>
          <div className="aside-toolbar">
            <AsideSearch
              value={listSearch}
              onChange={setListSearch}
              placeholder="搜索服务名称/URL"
            />
          </div>
          <div className="api-ext-type-tabs">
            {typeTabs.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`api-ext-type-tab${listType === t.key ? ' is-active' : ''}`}
                onClick={() => setListType(t.key)}
              >
                {t.label} ({t.count})
              </button>
            ))}
          </div>
          <div className="api-ext-list-scroll">
            {listLoading ? (
              <p className="tab-hint tab-hint--padded">加载中…</p>
            ) : !pagedList.length ? (
              <StudioEmptyTip>无匹配服务</StudioEmptyTip>
            ) : (
              <ul className="api-ext-svc-list">
                {pagedList.map((item) => (
                  <li
                    key={item.id}
                    className={`api-ext-svc-item${selectedId === item.id ? ' is-active' : ''}`}
                    onClick={() => {
                      setSelectedId(item.id)
                      setIsNew(false)
                      setAssertResults([])
                    }}
                  >
                    <span className="api-ext-svc-item__icon">{serviceIcon(item.serviceType)}</span>
                    <div className="api-ext-svc-item__main">
                      <span className="api-ext-svc-item__name">{item.name}</span>
                      <span className="api-ext-svc-item__url">{item.baseUrl}</span>
                      <Tag size="sm" bordered colors="neutral" className="api-ext-svc-item__type">
                        {serviceTypeLabel(item.serviceType)}
                      </Tag>
                    </div>
                    <Tag
                      size="sm"
                      bordered
                      colors={item.enabled ? 'secondary' : 'neutral'}
                      className="api-ext-svc-item__status"
                    >
                      {item.enabled ? '已启用' : '已停用'}
                    </Tag>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <footer className="api-ext-aside__foot">
            <TablePagination
              simple
              current={listPage}
              pageSize={LIST_PAGE_SIZE}
              total={filteredList.length}
              onChange={({ current }) => setListPage(current)}
            />
          </footer>
        </aside>

        {current ? (
          <>
            <main className="api-ext-main">
              <header className="api-ext-main__head">
                <div className="api-ext-main__head-left">
                  <Button
                    size="sm"
                    variant="light"
                    colors="neutral"
                    onClick={() => setSelectedId(null)}
                  >
                    <IconArrowLeft size={16} />
                  </Button>
                  <h2 className="api-ext-main__title">
                    {isNew ? '新建外部服务调用' : current.name}
                  </h2>
                </div>
                <div className="api-ext-main__actions">
                  <Button
                    size="sm"
                    variant="bordered"
                    colors="neutral"
                    loading={saving}
                    onClick={() => {
                      setSaving(true)
                      void (async () => {
                        try {
                          await saveCurrentToBackend()
                          toast.success('已保存到服务端')
                        } catch (error) {
                          toast.error(error instanceof Error ? error.message : '保存失败')
                        } finally {
                          setSaving(false)
                        }
                      })()
                    }}
                  >
                    保存
                  </Button>
                  <Button
                    size="sm"
                    colors="primary"
                    loading={sending}
                    onClick={() => void sendRequest()}
                  >
                    保存并调试
                  </Button>
                  <Button size="sm" variant="bordered" colors="neutral" onClick={duplicateService}>
                    复制服务
                  </Button>
                  <Button size="sm" variant="bordered" colors="danger" onClick={removeService}>
                    删除
                  </Button>
                </div>
              </header>
              <div className="api-ext-main-scroll">
                <section className="api-ext-section">
                  <h3 className="api-ext-section__title">基础信息</h3>
                  <div className="api-ext-base-form">
                    <div className="api-ext-base-form__grid">
                      <FormField name="服务名称">
                        <Input
                          value={current.name}
                          onChange={(e) => updateCurrent({ name: e.target.value })}
                        />
                      </FormField>
                      <FormField name="服务类型">
                        <Select
                          size="sm"
                          value={current.serviceType}
                          items={SERVICE_TYPE_ITEMS}
                          onValueChange={(v) =>
                            updateCurrent({ serviceType: v as ExternalServiceType })
                          }
                        />
                      </FormField>
                      <div className="api-ext-base-form__full">
                        <FormField name="Base URL">
                          <Input
                            value={current.baseUrl}
                            placeholder="https://user.api.demo.com"
                            onChange={(e) => updateCurrent({ baseUrl: e.target.value })}
                          />
                        </FormField>
                      </div>
                      <div className="api-ext-base-form__full">
                        <FormField name="描述">
                          <Textarea
                            rows={2}
                            value={current.description}
                            onChange={(e) => updateCurrent({ description: e.target.value })}
                          />
                        </FormField>
                      </div>
                      <FormField name="负责人">
                        <Input
                          value={current.owner}
                          onChange={(e) => updateCurrent({ owner: e.target.value })}
                        />
                      </FormField>
                      <FormField name="启用状态" layout="horizontal">
                        <div className="inline-flex items-center gap-2 text-sm">
                          <Switch
                            checked={current.enabled}
                            onCheckedChange={(v) => updateCurrent({ enabled: v === true })}
                          />
                          <span>{current.enabled ? '已启用' : '已停用'}</span>
                        </div>
                      </FormField>
                    </div>
                  </div>
                </section>

                <section className="api-ext-section api-ext-section--req">
                  <StudioSubTabs
                    className="api-ext-req-tabs"
                    tabClassName="api-ext-req-tab"
                    items={reqTabs}
                    active={reqTab}
                    onChange={setReqTab}
                  />

                  {reqTab === 'config' ? (
                    <>
                      <div className="api-ext-url-row">
                        <Select
                          size="sm"
                          className="w-[96px]"
                          value={current.method}
                          items={HTTP_METHODS_COMMON.map((m) => ({
                            id: m,
                            label: m,
                            value: m,
                          }))}
                          onValueChange={(v) => updateCurrent({ method: v })}
                        />
                        <Input
                          size="sm"
                          className="api-ext-url-row__path"
                          value={current.path}
                          placeholder="/api/v1/users/{{userId}}"
                          onChange={(e) => updateCurrent({ path: e.target.value })}
                          onBlur={() =>
                            updateCurrent({
                              pathVars: syncPathVarsFromPath(current.path, current.pathVars),
                            })
                          }
                        />
                        <Button
                          size="sm"
                          colors="primary"
                          loading={sending}
                          disabled={!['http', 'dubbo', 'database'].includes(current.serviceType)}
                          onClick={() => void sendRequest()}
                        >
                          发送请求
                        </Button>
                      </div>
                      <h4 className="api-ext-subtitle">路径变量</h4>
                      <ParamTable
                        rows={current.pathVars}
                        onChange={(pathVars) => updateCurrent({ pathVars })}
                      />
                      {current.serviceType === 'http' ? (
                        <>
                          <h4 className="api-ext-subtitle">查询参数</h4>
                          <ParamTable
                            rows={current.queryParams}
                            showEnabled
                            onChange={(queryParams) => updateCurrent({ queryParams })}
                          />
                        </>
                      ) : null}
                      {current.serviceType === 'http' || current.serviceType === 'database' ? (
                        <>
                          <h4 className="api-ext-subtitle">
                            {current.serviceType === 'database' ? '请求体 (SQL)' : '请求体'}
                          </h4>
                          <CodeEditor
                            minHeight={220}
                            value={current.bodyText}
                            language={guessCodeLanguage(current.bodyText, current.serviceType === 'database' ? 'plaintext' : 'json')}
                            onChange={(v) => updateCurrent({ bodyText: v })}
                            className="app-code-editor--fill"
                          />
                        </>
                      ) : null}
                      {current.serviceType === 'dubbo' ? (
                        <>
                          <h4 className="api-ext-subtitle">Dubbo 协议配置 (extra_config)</h4>
                          <p className="tab-hint">
                            支持 gateway_json / telnet 模式；telnet 需配置 host、port、interface、method、args
                          </p>
                          <div className="flex gap-2 mb-2">
                            <Button
                              size="sm"
                              variant="bordered"
                              colors="neutral"
                              onClick={() =>
                                updateCurrent({
                                  extraConfigJson: JSON.stringify(
                                    {
                                      dubbo: {
                                        mode: 'telnet',
                                        host: '127.0.0.1',
                                        port: 20880,
                                        interface: 'com.example.service.DemoService',
                                        method: 'hello',
                                        args: ['world'],
                                      },
                                    },
                                    null,
                                    2,
                                  ),
                                })
                              }
                            >
                              填入 Telnet 模板
                            </Button>
                            <Button
                              size="sm"
                              variant="bordered"
                              colors="neutral"
                              onClick={() =>
                                updateCurrent({
                                  extraConfigJson: JSON.stringify(
                                    {
                                      dubbo: {
                                        mode: 'gateway_json',
                                        gateway_url:
                                          current.baseUrl || 'http://127.0.0.1:8080/dubbo/invoke',
                                        interface: 'com.example.service.DemoService',
                                        method: 'hello',
                                        parameterTypes: ['java.lang.String'],
                                        args: ['world'],
                                      },
                                    },
                                    null,
                                    2,
                                  ),
                                })
                              }
                            >
                              填入 Gateway 模板
                            </Button>
                          </div>
                          <CodeEditor
                            language="json"
                            minHeight={280}
                            value={current.extraConfigJson}
                            onChange={(v) => updateCurrent({ extraConfigJson: v })}
                            className="app-code-editor--fill"
                          />
                        </>
                      ) : null}
                      {current.serviceType === 'database' ? (
                        <>
                          <h4 className="api-ext-subtitle">SQL 配置 (extra_config.sql)</h4>
                          <CodeEditor
                            language="json"
                            minHeight={240}
                            value={current.extraConfigJson}
                            onChange={(v) => updateCurrent({ extraConfigJson: v })}
                            className="app-code-editor--fill"
                          />
                          <p className="tab-hint">
                            请求体填写 SQL 语句；DSN 示例：mysql://user:pass@host:3306/db
                          </p>
                        </>
                      ) : null}
                    </>
                  ) : null}

                  {reqTab === 'headers' ? (
                    <ParamTable
                      rows={current.headers}
                      showEnabled
                      onChange={(headers) => updateCurrent({ headers })}
                    />
                  ) : null}
                  {reqTab === 'query' ? (
                    <ParamTable
                      rows={current.queryParams}
                      showEnabled
                      onChange={(queryParams) => updateCurrent({ queryParams })}
                    />
                  ) : null}
                  {reqTab === 'auth' ? (
                    <div className="api-ext-auth-form">
                      <FormField name="认证方式">
                        <Select
                          size="sm"
                          value={current.authType}
                          items={AUTH_TYPE_ITEMS}
                          onValueChange={(authType) => updateCurrent({ authType })}
                        />
                      </FormField>
                    </div>
                  ) : null}
                  {reqTab === 'prescript' ? (
                    <CodeEditor
                      language="javascript"
                      minHeight={320}
                      value={current.preScript}
                      onChange={(v) => updateCurrent({ preScript: v })}
                      className="app-code-editor--fill"
                    />
                  ) : null}
                  {reqTab === 'postscript' ? (
                    <CodeEditor
                      language="javascript"
                      minHeight={320}
                      value={current.postScript}
                      onChange={(v) => updateCurrent({ postScript: v })}
                      className="app-code-editor--fill"
                    />
                  ) : null}
                  {reqTab === 'assert' ? (
                    <div className="api-enc-assert">
                      <div className="api-enc-assert__head">
                        <span>断言规则</span>
                        <Button
                          size="sm"
                          variant="bordered"
                          colors="neutral"
                          onClick={() =>
                            updateCurrent({
                              assertRules: [
                                ...(current.assertRules || []),
                                {
                                  id: `a_${Date.now()}`,
                                  label: '新断言',
                                  kind: 'status',
                                  expected: '200',
                                },
                              ],
                            })
                          }
                        >
                          + 添加断言
                        </Button>
                      </div>
                      {(current.assertRules || []).map((rule, idx) => (
                        <div key={rule.id} className="api-enc-hdr-row api-enc-assert-row">
                          <Input
                            size="sm"
                            className="w-[120px]"
                            placeholder="名称"
                            value={rule.label}
                            onChange={(e) => {
                              const assertRules = [...current.assertRules]
                              assertRules[idx] = { ...rule, label: e.target.value }
                              updateCurrent({ assertRules })
                            }}
                          />
                          <Select
                            size="sm"
                            className="w-[130px]"
                            value={rule.kind}
                            items={ASSERT_KIND_ITEMS}
                            onValueChange={(v) => {
                              const assertRules = [...current.assertRules]
                              assertRules[idx] = {
                                ...rule,
                                kind: v as ExternalAssertRule['kind'],
                              }
                              updateCurrent({ assertRules })
                            }}
                          />
                          {rule.kind !== 'status' ? (
                            <Input
                              size="sm"
                              className="w-[140px]"
                              placeholder="$.code"
                              value={rule.jsonPath}
                              onChange={(e) => {
                                const assertRules = [...current.assertRules]
                                assertRules[idx] = { ...rule, jsonPath: e.target.value }
                                updateCurrent({ assertRules })
                              }}
                            />
                          ) : null}
                          {rule.kind !== 'jsonpath_exists' ? (
                            <Input
                              size="sm"
                              className="w-[100px]"
                              placeholder="期望值"
                              value={rule.expected}
                              onChange={(e) => {
                                const assertRules = [...current.assertRules]
                                assertRules[idx] = { ...rule, expected: e.target.value }
                                updateCurrent({ assertRules })
                              }}
                            />
                          ) : null}
                          <Button
                            size="sm"
                            variant="light"
                            colors="danger"
                            onClick={() =>
                              updateCurrent({
                                assertRules: current.assertRules.filter((r) => r.id !== rule.id),
                              })
                            }
                          >
                            删除
                          </Button>
                        </div>
                      ))}
                      {assertResults.length ? (
                        <div className="api-enc-assert-results">
                          <h4>最近断言结果</h4>
                          {assertResults.map((r, i) => (
                            <div key={i} className="api-enc-assert-result">
                              <Tag size="sm" bordered colors={r.passed ? 'secondary' : 'danger'}>
                                {r.passed ? '通过' : '失败'}
                              </Tag>
                              {r.rule.label}: {r.detail}
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </section>
              </div>
            </main>

            <aside className="api-ext-result">
              <StudioSubTabs
                className="api-ext-result-tabs"
                tabClassName="api-ext-result-tab"
                items={RESULT_TABS}
                active={resultTab}
                onChange={setResultTab}
              />
              {resultTab === 'response' ? (
                <div className="api-ext-result-body">
                  {lastMeta.status ? (
                    <div className="api-ext-res-bar">
                      <Tag size="sm" bordered colors={lastMeta.ok ? 'secondary' : 'danger'}>
                        {lastMeta.status}
                      </Tag>
                      <span>耗时: {lastMeta.ms}ms</span>
                      <span>大小: {lastMeta.size}</span>
                      <span className="api-ext-res-bar__time">{lastMeta.at}</span>
                    </div>
                  ) : null}
                  <StudioSubTabs
                    className="api-ext-mini-tabs"
                    tabClassName="api-ext-mini-tab"
                    items={RES_BODY_TABS}
                    active={resBodyTab}
                    onChange={setResBodyTab}
                  />
                  <div className="api-ext-res-toolbar">
                    <Button
                      size="sm"
                      variant="light"
                      colors="primary"
                      disabled={!lastResponse}
                      onClick={() => void copyResponse()}
                    >
                      <IconCopy size={14} />
                      复制
                    </Button>
                  </div>
                  <CodeEditor
                    readOnly
                    value={responseText}
                    language={guessCodeLanguage(responseText, 'plaintext')}
                    minHeight={280}
                    className="app-code-editor--fill"
                  />
                </div>
              ) : null}
              {resultTab === 'example' ? (
                <CodeEditor
                  readOnly
                  value={requestExampleText || '暂无请求示例'}
                  language={guessCodeLanguage(requestExampleText, 'plaintext')}
                  minHeight={280}
                  className="app-code-editor--fill"
                />
              ) : null}
              {resultTab === 'history' ? (
                <div className="api-workbench-table-host">
                  <AppTable
                    rowKey="id"
                    dataSource={current.callHistory}
                    columns={historyColumns}
                    pagination={false}
                    scroll={{ y: 320 }}
                  />
                </div>
              ) : null}
            </aside>
          </>
        ) : (
          <main className="api-ext-main api-ext-main--empty">
            <StudioEmptyTip>请选择或新建外部服务</StudioEmptyTip>
          </main>
        )}
      </div>

      <Dialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title="新建外部服务"
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button colors="primary" onClick={() => void confirmNew()}>创建</Button>
          </div>
        }
      >
        <div className="api-workbench__form">
          <FormField name="名称" required>
            <Input
              value={newForm.name}
              placeholder="请输入服务名称"
              onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
            />
          </FormField>
          <FormField name="类型">
            <Select
              size="sm"
              value={newForm.serviceType}
              items={SERVICE_TYPE_ITEMS}
              onValueChange={(v) =>
                setNewForm({ ...newForm, serviceType: v as ExternalServiceType })
              }
            />
          </FormField>
          <FormField name="Base URL">
            <Input
              value={newForm.baseUrl}
              placeholder="https://api.example.com"
              onChange={(e) => setNewForm({ ...newForm, baseUrl: e.target.value })}
            />
          </FormField>
        </div>
      </Dialog>
    </div>
  )
}
