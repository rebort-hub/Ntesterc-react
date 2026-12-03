import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoEncDebugAPI, ApiAutoToolAPI } from '@/api/apitest'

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
import { useUserStore } from '@/store/useUserStore'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { unwrapArray } from '../../utils'
import { evaluateAssertRules, runEncScript, type AssertCheckResult } from '../../utils/encAssertUtils'
import { buildEncryptedBody, randomBytesB64, randomHex } from '../../utils/encCrypto'
import { HTTP_METHODS_ALL } from '../../utils/httpMethodCatalog'
import { defaultAssertRules, type ExternalAssertRule } from '../../utils/useApiExternalDraft'
import {
  defaultEncConfig,
  defaultEncDebugSettings,
  encRowFromBackend,
  encRowToPayload,
  ENC_MODULE_OPTIONS,
  emptyEncDraft,
  encStatusTagColor,
  loadEncDraft,
  newEncInterfaceId,
  newEncLogId,
  saveEncDraft,
  statusLabel,
  type ApiEncDraft,
  type EncDebugLogRow,
  type EncDebugStatus,
  type EncInterfaceRow,
} from '../../utils/useApiEncDraft'
import { AsideSearch, MethodChip, StudioEmptyTip, StudioSubTabs } from './studio'

const HTTP_METHODS_COMMON = HTTP_METHODS_ALL.slice(0, 8)

const MAIN_TABS = [
  { key: 'debug', label: '调试' },
  { key: 'info', label: '接口信息' },
  { key: 'enc', label: '加密配置' },
  { key: 'headers', label: '请求头' },
  { key: 'body', label: '请求体' },
  { key: 'prescript', label: '预执行脚本' },
  { key: 'postscript', label: '后执行脚本' },
  { key: 'assert', label: '断言' },
  { key: 'settings', label: '调试设置' },
]

const REQ_PREVIEW_TABS = [
  { key: 'headers', label: '请求头' },
  { key: 'body', label: '请求体 (加密后)' },
  { key: 'curl', label: 'cURL' },
]

const RES_PREVIEW_TABS = [
  { key: 'body', label: '响应体' },
  { key: 'headers', label: '响应头' },
  { key: 'cookie', label: 'Cookie' },
  { key: 'actual', label: '实际请求' },
]

const SCHEME_ITEMS = ['AES + RSA + 签名', '仅 AES', '仅 HMAC 签名'].map((v) => ({
  id: v,
  label: v,
  value: v,
}))

const DATA_ENC_ITEMS = ['AES-256-CBC', 'AES-128-CBC'].map((v) => ({
  id: v,
  label: v,
  value: v,
}))

const PARAM_LOC_ITEMS = [
  { id: 'body', label: '请求体 (body)', value: 'body' },
  { id: 'header', label: '请求头 (header)', value: 'header' },
  { id: 'query', label: 'Query', value: 'query' },
]

const SIGN_ALG_ITEMS = ['HMAC-SHA256', 'HMAC-SHA1'].map((v) => ({
  id: v,
  label: v,
  value: v,
}))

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

export function EncDebugPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const userName = useUserStore((s) => s.userInfo?.userName || s.userInfo?.nickName || '当前用户')
  const [listSearch, setListSearch] = useState('')
  const [listStatus, setListStatus] = useState<'all' | EncDebugStatus>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [mainTab, setMainTab] = useState('debug')
  const [reqPreviewTab, setReqPreviewTab] = useState('body')
  const [resPreviewTab, setResPreviewTab] = useState('body')
  const [draft, setDraft] = useState<ApiEncDraft>(() => loadEncDraft(projectId))
  const [listLoading, setListLoading] = useState(false)
  const [encryptedPreview, setEncryptedPreview] = useState<Record<string, unknown> | null>(null)
  const [lastResponse, setLastResponse] = useState<Record<string, unknown> | null>(null)
  const [lastMeta, setLastMeta] = useState({ status: '', ms: 0, size: '' })
  const [assertResults, setAssertResults] = useState<AssertCheckResult[]>([])
  const [debugLogs, setDebugLogs] = useState<EncDebugLogRow[]>([])
  const [saving, setSaving] = useState(false)
  const [sending, setSending] = useState(false)
  const [newOpen, setNewOpen] = useState(false)
  const [newForm, setNewForm] = useState({
    title: '',
    moduleKey: 'order',
    method: 'POST',
    path: '',
  })

  const interfaces = draft.interfaces
  const current = interfaces.find((r) => r.id === selectedId) ?? null

  const filteredList = useMemo(() => {
    let rows = interfaces
    if (listStatus !== 'all') rows = rows.filter((r) => r.status === listStatus)
    const kw = listSearch.trim().toLowerCase()
    if (kw) {
      rows = rows.filter(
        (r) => r.title.toLowerCase().includes(kw) || r.path.toLowerCase().includes(kw),
      )
    }
    return rows
  }, [interfaces, listStatus, listSearch])

  const statusTabs = [
    { key: 'all' as const, label: '全部', count: interfaces.length },
    {
      key: 'progress' as const,
      label: '调通中',
      count: interfaces.filter((r) => r.status === 'progress').length,
    },
    {
      key: 'success' as const,
      label: '已调通',
      count: interfaces.filter((r) => r.status === 'success').length,
    },
    {
      key: 'failed' as const,
      label: '调通失败',
      count: interfaces.filter((r) => r.status === 'failed').length,
    },
  ]

  const groupedList = useMemo(() => {
    const map = new Map<string, { key: string; label: string; items: EncInterfaceRow[] }>()
    for (const row of filteredList) {
      if (!map.has(row.moduleKey)) {
        map.set(row.moduleKey, { key: row.moduleKey, label: row.moduleLabel, items: [] })
      }
      map.get(row.moduleKey)!.items.push(row)
    }
    return [...map.values()]
  }, [filteredList])

  const reqPreviewText = useMemo(() => {
    if (!current) return '—'
    if (reqPreviewTab === 'curl') {
      if (!encryptedPreview) return '点击「仅生成加密预览」或「发送请求」后显示'
      const url = `${current.baseUrl.replace(/\/$/, '')}${
        current.path.startsWith('/') ? current.path : `/${current.path}`
      }`
      return `curl -X ${current.method} '${url}' -H 'Content-Type: application/json' -d '${JSON.stringify(encryptedPreview)}'`
    }
    if (reqPreviewTab === 'headers') {
      const hdrs = current.headers.filter((h) => h.enabled !== false && h.key)
      if (!hdrs.length) return '暂无请求头，可在「请求头」Tab 中添加'
      return JSON.stringify(Object.fromEntries(hdrs.map((h) => [h.key, h.value])), null, 2)
    }
    return encryptedPreview
      ? JSON.stringify(encryptedPreview, null, 2)
      : '点击「仅生成加密预览」或「发送请求」后显示'
  }, [reqPreviewTab, current, encryptedPreview])

  const resPreviewText = useMemo(() => {
    if (!lastResponse) return '尚未发送请求'
    if (resPreviewTab === 'headers') return JSON.stringify(lastResponse.headers ?? {}, null, 2)
    if (resPreviewTab === 'cookie') return JSON.stringify(lastResponse.cookies ?? {}, null, 2)
    if (resPreviewTab === 'actual') {
      const actual = lastResponse.request ?? lastResponse.actual_request
      return actual ? JSON.stringify(actual, null, 2) : '暂无实际请求信息'
    }
    const body = lastResponse.body ?? lastResponse.response_body ?? lastResponse
    return typeof body === 'string' ? body : JSON.stringify(body, null, 2)
  }, [lastResponse, resPreviewTab])

  const stepActive = useMemo(() => {
    if (!current) return 0
    if (current.debugInfo.verified) return 4
    if (lastResponse) return 3
    if (encryptedPreview) return 2
    if (current.config.aesKeyB64 && current.config.signSecret) return 1
    return 0
  }, [current, encryptedPreview, lastResponse])

  const stepItems = [
    { title: '配置加密方案', description: current?.config.scheme ? '已选择方案' : '待配置' },
    { title: '填写密钥信息', description: current?.config.aesKeyB64 ? '密钥已填写' : '待填写' },
    {
      title: '发送请求',
      description: encryptedPreview || lastResponse ? '已发送/预览' : '待发送',
    },
    { title: '验证响应', description: lastResponse ? lastMeta.status || '已收到响应' : '待验证' },
    {
      title: '保存配置',
      description: current?.debugInfo.verified ? '已调通' : '待保存',
    },
  ]

  const logColumns = useMemo<DataColumn<EncDebugLogRow>[]>(
    () => [
      { title: '时间', dataIndex: 'at', width: 88 },
      {
        title: '状态',
        dataIndex: 'phase',
        width: 72,
        render: (phase: EncDebugLogRow['phase']) => (
          <Tag size="sm" bordered colors={phase === 'response' ? 'secondary' : 'primary'}>
            {phase === 'response' ? '响应' : '请求'}
          </Tag>
        ),
      },
      { title: '步骤', dataIndex: 'step', width: 140, ellipsis: true },
      { title: '详情', dataIndex: 'detail', ellipsis: true },
    ],
    [],
  )

  const persistLocal = useCallback(
    (next: ApiEncDraft) => {
      setDraft(next)
      saveEncDraft(projectId, next)
    },
    [projectId],
  )

  const loadFromBackend = useCallback(async () => {
    setListLoading(true)
    try {
      const res = await ApiAutoEncDebugAPI.listEncDebug({ project_id: projectId })
      const rows = unwrapArray<Record<string, unknown>>(res)
      if (rows.length) {
        const next = { interfaces: rows.map((r) => encRowFromBackend(r)) }
        persistLocal(next)
        setSelectedId(next.interfaces[0]?.id ?? null)
      } else {
        const empty = emptyEncDraft()
        persistLocal(empty)
        setSelectedId(null)
      }
    } catch {
      persistLocal(emptyEncDraft())
      setSelectedId(null)
    } finally {
      setListLoading(false)
    }
  }, [persistLocal, projectId])

  const saveCurrentToBackend = useCallback(
    async (row = current) => {
      if (!row) return row
      const payload = encRowToPayload(row, projectId)
      let backendId = row.backendId
      if (backendId) {
        await ApiAutoEncDebugAPI.updateEncDebug(backendId, payload)
      } else {
        const res = unwrapApiRecord(await ApiAutoEncDebugAPI.createEncDebug(payload))
        backendId = Number(res.id)
      }
      const saved = { ...row, backendId }
      const next = {
        interfaces: draft.interfaces.map((r) => (r.id === row.id ? saved : r)),
      }
      persistLocal(next)
      return saved
    },
    [current, draft.interfaces, persistLocal, projectId],
  )

  const updateCurrent = useCallback(
    (patch: Partial<EncInterfaceRow>) => {
      if (!current) return
      const next = {
        ...draft,
        interfaces: draft.interfaces.map((r) =>
          r.id === current.id ? { ...r, ...patch } : r,
        ),
      }
      persistLocal(next)
    },
    [current, draft, persistLocal],
  )

  const pushLog = useCallback((phase: 'request' | 'response', step: string, detail: string) => {
    const at = new Date().toLocaleTimeString('zh-CN', { hour12: false })
    setDebugLogs((prev) =>
      [{ id: newEncLogId(), at, phase, step, detail }, ...prev].slice(0, 50),
    )
  }, [])

  const buildPreview = useCallback(
    async (plainBodyOverride?: string) => {
      if (!current) return null
      const c = current
      const config = { ...c.config }
      if (!config.aesKeyB64) config.aesKeyB64 = randomBytesB64(32)
      if (!config.aesIvB64) config.aesIvB64 = randomBytesB64(16)
      if (!config.signSecret) config.signSecret = randomHex(32)
      if (config !== c.config) updateCurrent({ config })
      try {
        const plain = (plainBodyOverride ?? c.plainBody)?.trim() || '{}'
        JSON.parse(plain)
        const payload = await buildEncryptedBody({
          plainBody: plain,
          aesKeyB64: config.aesKeyB64,
          aesIvB64: config.aesIvB64,
          signSecret: config.signSecret,
          keyId: config.keyId || 'default',
        })
        setEncryptedPreview(payload as unknown as Record<string, unknown>)
        pushLog('request', '生成加密体', config.dataEncryption)
        return payload
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '加密失败')
        return null
      }
    },
    [current, pushLog, updateCurrent],
  )

  const sendRequest = useCallback(async () => {
    if (!current) return
    setSending(true)
    setAssertResults([])
    updateCurrent({ status: 'progress' })
    try {
      const ctx = runEncScript(current.preScript, {
        plainBody: current.plainBody,
        headers: current.headers,
        config: current.config,
      })
      const plainBody = String(ctx.plainBody ?? current.plainBody)
      if (plainBody !== current.plainBody) updateCurrent({ plainBody })
      const bodyObj = await buildPreview(plainBody)
      if (!bodyObj) return
      const url = `${current.baseUrl.replace(/\/$/, '')}${
        current.path.startsWith('/') ? current.path : `/${current.path}`
      }`
      const headers = current.headers
        .filter((h) => h.enabled && h.key)
        .map((h) => ({ key: h.key, value: h.value }))
      pushLog('request', '发送 HTTP 请求', url)
      const t0 = performance.now()
      const res = (await ApiAutoToolAPI.httpPreview({
        method: current.method,
        url,
        headers,
        body_text: JSON.stringify(bodyObj),
        timeout_sec: current.debugSettings?.timeoutSec ?? 30,
        verify_ssl: current.debugSettings?.verifySsl ?? false,
      })) as Record<string, unknown>
      const data = (res as { data?: Record<string, unknown> }).data ?? res
      runEncScript(current.postScript, { response: data, plainBody, headers: current.headers })
      setLastResponse(data)
      const sc = Number(data.status_code ?? 0)
      setLastMeta({
        status: sc ? `HTTP ${sc}` : '—',
        ms: Math.round(performance.now() - t0),
        size: `${JSON.stringify(data).length}B`,
      })
      const assertCheck = await evaluateAssertRules(current.assertRules || [], data)
      setAssertResults(assertCheck.results)
      const httpOk = sc >= 200 && sc < 300
      const finalPassed = httpOk && assertCheck.passed
      if (!assertCheck.passed) {
        pushLog(
          'response',
          '断言检查',
          `${assertCheck.results.filter((r) => !r.passed).length} 条未通过`,
        )
      }
      const nextStatus: EncDebugStatus = finalPassed ? 'success' : 'failed'
      const nextDebugInfo = {
        ...current.debugInfo,
        verified: finalPassed,
        lastDebugAt: new Date().toLocaleString('zh-CN'),
        user: String(current.debugInfo.user || userName),
      }
      updateCurrent({ status: nextStatus, debugInfo: nextDebugInfo })
      pushLog('response', 'HTTP 响应', `${sc} · ${Math.round(performance.now() - t0)}ms`)
      if (current.debugSettings?.autoSaveOnSuccess !== false || !finalPassed) {
        try {
          await saveCurrentToBackend({
            ...current,
            plainBody,
            status: nextStatus,
            debugInfo: nextDebugInfo,
          })
        } catch {
          /* 同步失败不阻断 */
        }
      }
      if (finalPassed) toast.success('调试通过')
      else toast.warning('调试未通过（HTTP 或断言失败）')
    } catch (error) {
      updateCurrent({
        status: 'failed',
        debugInfo: { ...current.debugInfo, verified: false },
      })
      toast.error(error instanceof Error ? error.message : '发送失败')
    } finally {
      setSending(false)
    }
  }, [
    buildPreview,
    current,
    pushLog,
    saveCurrentToBackend,
    updateCurrent,
    userName,
  ])

  const confirmNew = useCallback(async () => {
    if (!newForm.title.trim() || !newForm.path.trim()) {
      toast.warning('请填写名称与路径')
      return
    }
    const mod = ENC_MODULE_OPTIONS.find((m) => m.key === newForm.moduleKey)
    const row: EncInterfaceRow = {
      id: newEncInterfaceId(),
      moduleKey: newForm.moduleKey,
      moduleLabel: mod?.label || newForm.moduleKey,
      method: newForm.method,
      path: newForm.path,
      title: newForm.title,
      status: 'pending',
      config: defaultEncConfig(),
      debugInfo: { verified: false, lastDebugAt: '', user: '', remark: '' },
      plainBody: '{}',
      headers: [{ key: 'Content-Type', value: 'application/json', enabled: true }],
      baseUrl: 'https://api.example.com',
      preScript: '',
      postScript: '',
      assertRules: defaultAssertRules(),
      debugSettings: defaultEncDebugSettings(),
    }
    const next = { interfaces: [row, ...draft.interfaces] }
    persistLocal(next)
    setSelectedId(row.id)
    setNewOpen(false)
    try {
      await saveCurrentToBackend(row)
      toast.success('已创建并同步到服务端')
    } catch (error) {
      toast.warning(
        error instanceof Error ? error.message : '已创建本地草稿，同步服务端失败',
      )
    }
  }, [draft.interfaces, newForm, persistLocal, saveCurrentToBackend])

  const removeInterface = useCallback(() => {
    if (!current) return
    confirm({
      title: '删除加密接口',
      content: `确定删除「${current.title}」吗？`,
      onOk: async () => {
        try {
          if (current.backendId) {
            await ApiAutoEncDebugAPI.deleteEncDebug([current.backendId])
          }
          const next = { interfaces: draft.interfaces.filter((r) => r.id !== current.id) }
          persistLocal(next)
          setSelectedId(next.interfaces[0]?.id ?? null)
          toast.success('已删除')
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '删除失败')
        }
      },
    })
  }, [current, draft.interfaces, persistLocal])

  const selectInterface = useCallback((id: string) => {
    setSelectedId(id)
    setEncryptedPreview(null)
    setLastResponse(null)
    setAssertResults([])
    setDebugLogs([])
  }, [])

  const renderEncPreview = () => (
    <div className="api-enc-preview">
      <div className="api-enc-preview__block">
        <div className="api-enc-preview__head">
          <div className="api-enc-preview__head-top">
            <span>请求预览（加密后）</span>
          </div>
          <StudioSubTabs
            className="api-enc-mini-tabs api-enc-mini-tabs--block"
            tabClassName="api-enc-mini-tab"
            items={REQ_PREVIEW_TABS}
            active={reqPreviewTab}
            onChange={setReqPreviewTab}
          />
        </div>
        <CodeEditor
          readOnly
          value={reqPreviewText}
          language={guessCodeLanguage(reqPreviewText, 'json')}
          minHeight={240}
          className="app-code-editor--fill"
        />
      </div>
      <div className="api-enc-preview__block">
        <div className="api-enc-preview__head">
          <div className="api-enc-preview__head-top">
            <span>响应结果</span>
            {lastMeta.status ? (
              <span className="api-enc-res-meta">
                {lastMeta.status} · {lastMeta.ms}ms · {lastMeta.size}
              </span>
            ) : null}
          </div>
          <StudioSubTabs
            className="api-enc-mini-tabs api-enc-mini-tabs--block"
            tabClassName="api-enc-mini-tab"
            items={RES_PREVIEW_TABS}
            active={resPreviewTab}
            onChange={setResPreviewTab}
          />
        </div>
        <CodeEditor
          readOnly
          value={resPreviewText}
          language={guessCodeLanguage(resPreviewText, 'plaintext')}
          minHeight={240}
          className="app-code-editor--fill"
        />
      </div>
    </div>
  )

  useEffect(() => {
    setDraft(loadEncDraft(projectId))
    setSelectedId(null)
    setEncryptedPreview(null)
    setLastResponse(null)
    setDebugLogs([])
    void loadFromBackend()
  }, [projectId, reloadToken, loadFromBackend])

  return (
    <div className="api-enc-page art-full-height">
      <div className="api-enc-workbench">
        <div className="api-enc-row">
          <aside className="studio-aside api-enc-aside">
            <div className="aside-toolbar">
              <AsideSearch
                value={listSearch}
                onChange={setListSearch}
                placeholder="搜索接口名称/接口路径"
              />
            </div>
            <div className="api-enc-status-tabs">
              {statusTabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`api-enc-status-tab${listStatus === t.key ? ' is-active' : ''}`}
                  onClick={() => setListStatus(t.key)}
                >
                  {t.label} ({t.count})
                </button>
              ))}
            </div>
            <div className="api-enc-list-scroll">
              {listLoading ? (
                <p className="tab-hint tab-hint--padded">加载中…</p>
              ) : !groupedList.length ? (
                <StudioEmptyTip>无匹配接口</StudioEmptyTip>
              ) : (
                groupedList.map((grp) => (
                  <div key={grp.key} className="api-enc-module">
                    <div className="api-enc-module__title">{grp.label}</div>
                    <ul className="api-enc-if-list">
                      {grp.items.map((item) => (
                        <li
                          key={item.id}
                          className={`api-enc-if-item${selectedId === item.id ? ' is-active' : ''}`}
                          onClick={() => selectInterface(item.id)}
                        >
                          <MethodChip method={item.method} />
                          <div className="api-enc-if-item__main">
                            <span className="api-enc-if-item__path">{item.path}</span>
                            <span className="api-enc-if-item__title">{item.title}</span>
                          </div>
                          <Tag size="sm" bordered colors={encStatusTagColor(item.status)}>
                            {statusLabel(item.status)}
                          </Tag>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
            <div className="api-enc-aside__foot">
              <Button size="sm" colors="primary" className="w-full" onClick={() => setNewOpen(true)}>
                + 新建加密接口
              </Button>
            </div>
          </aside>

          {current ? (
            <main className="api-enc-main">
              <header className="api-enc-main__head">
                <div>
                  <h2 className="api-enc-main__title">加密接口调通</h2>
                  <p className="api-enc-main__desc">
                    对需要加密的接口进行参数加密、签名生成与调试，确保接口可正常调用
                  </p>
                </div>
                <div className="api-enc-main__actions">
                  <Tag size="sm" bordered colors={encStatusTagColor(current.status)}>
                    {statusLabel(current.status)}
                  </Tag>
                  <Button size="sm" variant="bordered" colors="danger" onClick={removeInterface}>
                    删除
                  </Button>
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
                    保存配置
                  </Button>
                  <Button
                    size="sm"
                    variant="bordered"
                    colors="neutral"
                    onClick={() => void buildPreview()}
                  >
                    仅生成加密预览
                  </Button>
                  <Button size="sm" colors="primary" loading={sending} onClick={() => void sendRequest()}>
                    发送请求
                  </Button>
                </div>
              </header>
              <div className="api-enc-url-bar">
                <Select
                  size="sm"
                  className="w-[100px]"
                  value={current.method}
                  items={HTTP_METHODS_COMMON.map((m) => ({ id: m, label: m, value: m }))}
                  onValueChange={(v) => updateCurrent({ method: v })}
                />
                <Input
                  size="sm"
                  className="api-enc-url-bar__path"
                  value={current.path}
                  onChange={(e) => updateCurrent({ path: e.target.value })}
                />
              </div>
              <div className="api-enc-main-tabs">
                <StudioSubTabs
                  className="api-enc-main-tabs__inner"
                  tabClassName="api-enc-main-tab"
                  items={MAIN_TABS}
                  active={mainTab}
                  onChange={setMainTab}
                />
              </div>
              <div className="api-enc-main-body">
                {mainTab === 'debug' ? (
                  <div className="api-enc-debug-panel">
                    <p className="api-enc-debug-panel__hint">
                      使用顶部地址栏发送请求，下方预览加密后的请求与响应结果。
                    </p>
                    {renderEncPreview()}
                  </div>
                ) : null}

                {mainTab === 'enc' ? (
                  <div className="api-enc-split">
                    <div className="api-enc-form">
                      <FormField name="加密方案">
                        <Select
                          size="sm"
                          value={current.config.scheme}
                          items={SCHEME_ITEMS}
                          onValueChange={(v) =>
                            updateCurrent({ config: { ...current.config, scheme: v } })
                          }
                        />
                      </FormField>
                      <FormField name="数据加密方式">
                        <Select
                          size="sm"
                          value={current.config.dataEncryption}
                          items={DATA_ENC_ITEMS}
                          onValueChange={(v) =>
                            updateCurrent({ config: { ...current.config, dataEncryption: v } })
                          }
                        />
                      </FormField>
                      <FormField name="参数加密位置">
                        <Select
                          size="sm"
                          value={current.config.paramLocation}
                          items={PARAM_LOC_ITEMS}
                          onValueChange={(v) =>
                            updateCurrent({
                              config: {
                                ...current.config,
                                paramLocation: v as EncInterfaceRow['config']['paramLocation'],
                              },
                            })
                          }
                        />
                      </FormField>
                      <FormField name="AES Key">
                        <div className="api-enc-key-row">
                          <Input
                            value={current.config.aesKeyB64}
                            placeholder="Base64"
                            onChange={(e) =>
                              updateCurrent({
                                config: { ...current.config, aesKeyB64: e.target.value },
                              })
                            }
                          />
                          <Button
                            size="sm"
                            variant="bordered"
                            colors="neutral"
                            onClick={() =>
                              updateCurrent({
                                config: {
                                  ...current.config,
                                  aesKeyB64: randomBytesB64(32),
                                },
                              })
                            }
                          >
                            随机生成
                          </Button>
                        </div>
                      </FormField>
                      <FormField name="AES IV">
                        <div className="api-enc-key-row">
                          <Input
                            value={current.config.aesIvB64}
                            placeholder="Base64"
                            onChange={(e) =>
                              updateCurrent({
                                config: { ...current.config, aesIvB64: e.target.value },
                              })
                            }
                          />
                          <Button
                            size="sm"
                            variant="bordered"
                            colors="neutral"
                            onClick={() =>
                              updateCurrent({
                                config: {
                                  ...current.config,
                                  aesIvB64: randomBytesB64(16),
                                },
                              })
                            }
                          >
                            随机生成
                          </Button>
                        </div>
                      </FormField>
                      <FormField name="RSA 公钥">
                        <Textarea
                          rows={4}
                          value={current.config.rsaPublicKey}
                          placeholder="-----BEGIN PUBLIC KEY-----"
                          onChange={(e) =>
                            updateCurrent({
                              config: { ...current.config, rsaPublicKey: e.target.value },
                            })
                          }
                        />
                      </FormField>
                      <FormField name="签名算法">
                        <Select
                          size="sm"
                          value={current.config.signAlgorithm}
                          items={SIGN_ALG_ITEMS}
                          onValueChange={(v) =>
                            updateCurrent({ config: { ...current.config, signAlgorithm: v } })
                          }
                        />
                      </FormField>
                      <FormField name="签名密钥">
                        <div className="api-enc-key-row">
                          <Input
                            type="password"
                            value={current.config.signSecret}
                            placeholder="签名密钥"
                            onChange={(e) =>
                              updateCurrent({
                                config: { ...current.config, signSecret: e.target.value },
                              })
                            }
                          />
                          <Button
                            size="sm"
                            variant="bordered"
                            colors="neutral"
                            onClick={() =>
                              updateCurrent({
                                config: {
                                  ...current.config,
                                  signSecret: randomHex(32),
                                },
                              })
                            }
                          >
                            随机生成
                          </Button>
                        </div>
                      </FormField>
                      <FormField name="Key ID">
                        <Input
                          value={current.config.keyId}
                          placeholder="ecommerce_test_2024"
                          onChange={(e) =>
                            updateCurrent({
                              config: { ...current.config, keyId: e.target.value },
                            })
                          }
                        />
                      </FormField>
                    </div>
                    {renderEncPreview()}
                  </div>
                ) : null}

                {mainTab === 'body' ? (
                  <CodeEditor
                    minHeight={320}
                    value={current.plainBody}
                    language={guessCodeLanguage(current.plainBody, 'json')}
                    onChange={(v) => updateCurrent({ plainBody: v })}
                    className="app-code-editor--fill"
                  />
                ) : null}

                {mainTab === 'headers' ? (
                  <div className="api-enc-headers">
                    {current.headers.map((h, idx) => (
                      <div key={idx} className="api-enc-hdr-row">
                        <Checkbox
                          checked={h.enabled}
                          onCheckedChange={(v) => {
                            const headers = [...current.headers]
                            headers[idx] = { ...h, enabled: v === true }
                            updateCurrent({ headers })
                          }}
                        />
                        <Input
                          size="sm"
                          className="w-[140px]"
                          value={h.key}
                          onChange={(e) => {
                            const headers = [...current.headers]
                            headers[idx] = { ...h, key: e.target.value }
                            updateCurrent({ headers })
                          }}
                        />
                        <Input
                          size="sm"
                          className="api-enc-hdr-row__value"
                          value={h.value}
                          onChange={(e) => {
                            const headers = [...current.headers]
                            headers[idx] = { ...h, value: e.target.value }
                            updateCurrent({ headers })
                          }}
                        />
                      </div>
                    ))}
                    <Button
                      size="sm"
                      variant="bordered"
                      colors="neutral"
                      className="mt-2"
                      onClick={() =>
                        updateCurrent({
                          headers: [...current.headers, { key: '', value: '', enabled: true }],
                        })
                      }
                    >
                      + 请求头
                    </Button>
                  </div>
                ) : null}

                {mainTab === 'info' ? (
                  <div className="api-enc-form api-enc-form--info">
                    <FormField name="接口名称">
                      <Input
                        value={current.title}
                        onChange={(e) => updateCurrent({ title: e.target.value })}
                      />
                    </FormField>
                    <FormField name="所属模块">
                      <Select
                        size="sm"
                        value={current.moduleKey}
                        items={ENC_MODULE_OPTIONS.map((m) => ({
                          id: m.key,
                          label: m.label,
                          value: m.key,
                        }))}
                        onValueChange={(v) => {
                          const mod = ENC_MODULE_OPTIONS.find((m) => m.key === v)
                          updateCurrent({ moduleKey: v, moduleLabel: mod?.label || v })
                        }}
                      />
                    </FormField>
                    <FormField name="Base URL">
                      <Input
                        value={current.baseUrl}
                        placeholder="https://api.example.com"
                        onChange={(e) => updateCurrent({ baseUrl: e.target.value })}
                      />
                    </FormField>
                    <FormField name="备注">
                      <Textarea
                        rows={2}
                        value={current.debugInfo.remark}
                        onChange={(e) =>
                          updateCurrent({
                            debugInfo: { ...current.debugInfo, remark: e.target.value },
                          })
                        }
                      />
                    </FormField>
                  </div>
                ) : null}

                {mainTab === 'prescript' ? (
                  <>
                    <p className="tab-hint">发送前执行，可修改 ctx.plainBody / ctx.headers / ctx.config</p>
                    <CodeEditor
                      language="javascript"
                      minHeight={320}
                      value={current.preScript}
                      onChange={(v) => updateCurrent({ preScript: v })}
                      className="app-code-editor--fill"
                    />
                  </>
                ) : null}

                {mainTab === 'postscript' ? (
                  <>
                    <p className="tab-hint">响应后执行，可用 ctx.response 读取响应数据</p>
                    <CodeEditor
                      language="javascript"
                      minHeight={320}
                      value={current.postScript}
                      onChange={(v) => updateCurrent({ postScript: v })}
                      className="app-code-editor--fill"
                    />
                  </>
                ) : null}

                {mainTab === 'assert' ? (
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

                {mainTab === 'settings' ? (
                  <div className="api-enc-form">
                    <FormField name="超时 (秒)">
                      <Input
                        type="number"
                        min={1}
                        max={600}
                        value={String(current.debugSettings?.timeoutSec ?? 30)}
                        onChange={(e) =>
                          updateCurrent({
                            debugSettings: {
                              ...current.debugSettings,
                              timeoutSec: Number(e.target.value) || 30,
                            },
                          })
                        }
                      />
                    </FormField>
                    <FormField name="校验 SSL" layout="horizontal">
                      <div className="inline-flex items-center gap-2 text-sm">
                        <Switch
                          checked={current.debugSettings?.verifySsl ?? false}
                          onCheckedChange={(v) =>
                            updateCurrent({
                              debugSettings: { ...current.debugSettings, verifySsl: v === true },
                            })
                          }
                        />
                        <span>{current.debugSettings?.verifySsl ? '校验证书' : '跳过校验'}</span>
                      </div>
                    </FormField>
                    <FormField name="成功后自动保存" layout="horizontal">
                      <div className="inline-flex items-center gap-2 text-sm">
                        <Switch
                          checked={current.debugSettings?.autoSaveOnSuccess ?? true}
                          onCheckedChange={(v) =>
                            updateCurrent({
                              debugSettings: {
                                ...current.debugSettings,
                                autoSaveOnSuccess: v === true,
                              },
                            })
                          }
                        />
                        <span>{current.debugSettings?.autoSaveOnSuccess ? '开启' : '关闭'}</span>
                      </div>
                    </FormField>
                    <FormField name="断言失败即失败" layout="horizontal">
                      <div className="inline-flex items-center gap-2 text-sm">
                        <Switch
                          checked={current.debugSettings?.stopOnAssertFail ?? true}
                          onCheckedChange={(v) =>
                            updateCurrent({
                              debugSettings: {
                                ...current.debugSettings,
                                stopOnAssertFail: v === true,
                              },
                            })
                          }
                        />
                        <span>{current.debugSettings?.stopOnAssertFail ? '开启' : '关闭'}</span>
                      </div>
                    </FormField>
                  </div>
                ) : null}
              </div>
            </main>
          ) : (
            <main className="api-enc-main api-enc-main--empty">
              <StudioEmptyTip>请选择左侧加密接口</StudioEmptyTip>
            </main>
          )}

          {current ? (
            <aside className="api-enc-steps">
              <h3 className="api-enc-steps__title">调试步骤</h3>
              <ol className="api-enc-vertical-steps">
                {stepItems.map((item, index) => (
                  <li
                    key={item.title}
                    className={`api-enc-vertical-steps__item${
                      index < stepActive ? ' is-done' : ''
                    }${index === stepActive ? ' is-current' : ''}`}
                  >
                    <span className="api-enc-vertical-steps__dot">{index + 1}</span>
                    <div>
                      <div className="api-enc-vertical-steps__title">{item.title}</div>
                      {item.description ? (
                        <div className="api-enc-vertical-steps__desc">{item.description}</div>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
              <div className="api-enc-steps__info">
                <h4>调通信息</h4>
                <Tag size="sm" bordered colors={encStatusTagColor(current.status)}>
                  {statusLabel(current.status)}
                </Tag>
                {current.debugInfo.lastDebugAt ? (
                  <p>最近调通：{current.debugInfo.lastDebugAt}</p>
                ) : null}
                {current.debugInfo.user ? <p>操作人：{current.debugInfo.user}</p> : null}
                {current.debugInfo.remark ? <p>备注：{current.debugInfo.remark}</p> : null}
              </div>
            </aside>
          ) : null}
        </div>

        <section className="api-enc-logs">
          <header className="api-enc-logs__head">
            <span>调试日志</span>
            <Button
              size="sm"
              variant="light"
              colors="primary"
              disabled={!debugLogs.length}
              onClick={() => setDebugLogs([])}
            >
              清空
            </Button>
          </header>
          <div className="api-workbench-table-host">
            <AppTable
              rowKey="id"
              dataSource={debugLogs}
              columns={logColumns}
              pagination={false}
              scroll={{ y: 160 }}
            />
          </div>
        </section>
      </div>

      <Dialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title="新建加密接口"
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button colors="primary" onClick={() => void confirmNew()}>确定</Button>
          </div>
        }
      >
        <div className="api-workbench__form">
          <FormField name="名称" required>
            <Input
              value={newForm.title}
              onChange={(e) => setNewForm({ ...newForm, title: e.target.value })}
            />
          </FormField>
          <FormField name="模块">
            <Select
              size="sm"
              value={newForm.moduleKey}
              items={ENC_MODULE_OPTIONS.map((m) => ({
                id: m.key,
                label: m.label,
                value: m.key,
              }))}
              onValueChange={(v) => setNewForm({ ...newForm, moduleKey: v })}
            />
          </FormField>
          <FormField name="方法">
            <Select
              size="sm"
              value={newForm.method}
              items={HTTP_METHODS_COMMON.map((m) => ({ id: m, label: m, value: m }))}
              onValueChange={(v) => setNewForm({ ...newForm, method: v })}
            />
          </FormField>
          <FormField name="路径" required>
            <Input
              value={newForm.path}
              onChange={(e) => setNewForm({ ...newForm, path: e.target.value })}
            />
          </FormField>
        </div>
      </Dialog>
    </div>
  )
}
