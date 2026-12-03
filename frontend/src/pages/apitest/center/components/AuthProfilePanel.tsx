import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ApiAutoAuthProfileAPI,
  ApiAutoEnvironmentAPI,
  ApiAutoRequestAPI,
  ApiAutoRunLogAPI,
  ApiAutoToolAPI,
} from '@/api/apitest'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import CodeEditor, { guessCodeLanguage } from '@/components/core/editors/CodeEditor'
import Select from '@ntestercui/Select'
import Switch from '@ntestercui/Switch'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Popover } from '@ntestercui/Popover'
import { IconCopy, IconDots, IconEye, IconEyeOff, IconTrash } from '@tabler/icons-react'
import FormField from '@/components/business/FormField'
import { TableActionIcon } from '@/components/business/TableActions'
import { AppTable } from '@/components/core/tables'
import type { ApiAutoEnvironment } from '@/api/apitest/types'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { unwrapArray } from '../../utils'
import {
  AUTH_TYPE_OPTIONS,
  HTTP_METHODS,
  authTypeMeta,
  buildAuthConfig,
  buildCodeSnippet,
  buildPreviewHeaders,
  defaultAuthDraft,
  formatPreviewBody,
  loadAuthDraft,
  parseAuthConfig,
  saveAuthDraft,
  type ApiAuthDraft,
  type HttpPreviewResult,
} from '../../utils/useApiAuthDraft'
import { AsideSearch, KvRowsEditor, StudioEmptyTip, StudioSubTabs } from './studio'

interface AuthRow {
  id: number
  name: string
  code?: string
  auth_type: string
  config: Record<string, unknown>
}

interface LinkedRequest {
  id: number
  name?: string
  method?: string
  url_path?: string
  path?: string
  extra_config?: Record<string, unknown>
}

function collectLinkedRequestIds(
  authProfileId: number,
  configuredIds: number[],
  requests: LinkedRequest[],
): number[] {
  const ids = new Set(configuredIds)
  for (const req of requests) {
    const raw = req.extra_config?.auth_profile_id
    if (raw != null && Number(raw) === authProfileId) ids.add(req.id)
  }
  return [...ids]
}

type TagColor = 'primary' | 'secondary' | 'warning' | 'danger' | 'neutral'

const CODE_LANGS = ['curl', 'JavaScript', 'Java', 'Python', 'Go', 'PHP']

const AUTH_TYPE_ITEMS = AUTH_TYPE_OPTIONS.map((o) => ({
  id: o.value,
  label: o.label,
  value: o.value,
}))

const METHOD_ITEMS = HTTP_METHODS.map((m) => ({ id: m, label: m, value: m }))

const CONFIG_SOURCE_OPTIONS = [
  { value: 'manual', label: '手动输入' },
  { value: 'env', label: '环境变量' },
  { value: 'global', label: '全局参数' },
  { value: 'script', label: '自动获取（脚本）' },
]

function newAuthProfileCode() {
  return `AUTH-${Date.now()}`
}

function tagColorFor(type: string): TagColor {
  const t = authTypeMeta(type).tagType
  if (t === 'success') return 'secondary'
  if (t === 'info') return 'neutral'
  if (t === 'primary' || t === 'warning' || t === 'danger') return t
  return 'neutral'
}

function kvToJson(rows: { key: string; value: string }[]) {
  return JSON.stringify(
    rows.map((r) => ({ key: r.key, value: r.value, enabled: true, description: '' })),
    null,
    2,
  )
}

function jsonToKv(raw: string): { key: string; value: string }[] {
  try {
    const arr = JSON.parse(raw || '[]')
    if (!Array.isArray(arr)) return []
    return arr.map((x: Record<string, unknown>) => ({
      key: x?.key != null ? String(x.key) : '',
      value: x?.value != null ? String(x.value) : '',
    }))
  } catch {
    return []
  }
}

function emptyConfigFields() {
  return {
    token: '',
    tokenPrefix: 'Bearer',
    headerName: 'Authorization',
    username: '',
    password: '',
    headerValue: '',
    oauthGrantType: 'password',
    oauthTokenUrl: '',
    oauthClientId: '',
    oauthClientSecret: '',
    oauthAccessToken: '',
    jwtSecret: '',
    jwtAlgorithm: 'HS256',
    jwtPayload: '{}',
    customHeaderValue: '',
  }
}

function Segmented({
  value,
  options,
  onChange,
  className,
}: {
  value: string
  options: { value: string; label: string }[]
  onChange: (v: string) => void
  className?: string
}) {
  return (
    <div className={`body-mode-radio${className ? ` ${className}` : ''}`} role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={`body-mode-radio__btn${value === o.value ? ' is-active' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function AuthProfilePanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [creating, setCreating] = useState(false)
  const [sending, setSending] = useState(false)
  const [authList, setAuthList] = useState<AuthRow[]>([])
  const [authSearch, setAuthSearch] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [mainTab, setMainTab] = useState('config')
  const [previewSubTab, setPreviewSubTab] = useState('headers')
  const [codeLang, setCodeLang] = useState('curl')
  const [tokenRevealed, setTokenRevealed] = useState(false)
  const [createVisible, setCreateVisible] = useState(false)
  const [createForm, setCreateForm] = useState({ name: 'Bearer Token', auth_type: 'bearer' })
  const [itemMenuId, setItemMenuId] = useState<number | null>(null)
  const [form, setForm] = useState({ name: '', auth_type: 'bearer' })
  const [draft, setDraft] = useState<ApiAuthDraft>(defaultAuthDraft())
  const [configFields, setConfigFields] = useState(emptyConfigFields)
  const [previewHeaders, setPreviewHeaders] = useState<{ key: string; value: string; locked?: boolean }[]>([])
  const [previewResult, setPreviewResult] = useState<HttpPreviewResult | null>(null)
  const [environments, setEnvironments] = useState<ApiAutoEnvironment[]>([])
  const [allRequests, setAllRequests] = useState<LinkedRequest[]>([])
  const [linkedRequestIds, setLinkedRequestIds] = useState<number[]>([])
  const [linkedRequests, setLinkedRequests] = useState<LinkedRequest[]>([])
  const [linkedLoading, setLinkedLoading] = useState(false)
  const [usageRecords, setUsageRecords] = useState<Array<Record<string, unknown>>>([])
  const [usageLoading, setUsageLoading] = useState(false)
  const [operationLogs, setOperationLogs] = useState<Array<Record<string, unknown>>>([])
  const [opLogLoading, setOpLogLoading] = useState(false)
  const [addRequestId, setAddRequestId] = useState<string>('none')

  const selectedAuth = useMemo(
    () => authList.find((a) => a.id === selectedId) || null,
    [authList, selectedId],
  )

  const filteredList = useMemo(() => {
    const q = authSearch.trim().toLowerCase()
    if (!q) return authList
    return authList.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.auth_type.toLowerCase().includes(q) ||
        authTypeMeta(a.auth_type).label.toLowerCase().includes(q),
    )
  }, [authList, authSearch])

  const linkedCount = linkedRequestIds.length

  const mainTabs = useMemo(
    () => [
      { key: 'config', label: '配置' },
      { key: 'preview', label: '预览' },
      { key: 'apis', label: `关联接口 (${linkedCount})` },
      { key: 'usage', label: '使用记录' },
      { key: 'log', label: '操作日志' },
    ],
    [linkedCount],
  )

  const previewSubTabs = useMemo(
    () => [
      { key: 'headers', label: `请求头 (${previewHeaders.length})` },
      { key: 'params', label: `请求参数 (${draft.previewQuery.length})` },
      {
        key: 'response',
        label: previewResult ? `返回结果 (${previewResult.status_code ?? '—'})` : '返回结果',
      },
    ],
    [draft.previewQuery.length, previewHeaders.length, previewResult],
  )

  const envItems = useMemo(
    () => [
      { id: 'none', label: '所属环境', value: 'none' },
      ...environments.map((e) => ({ id: String(e.id), label: e.name, value: String(e.id) })),
    ],
    [environments],
  )

  const codeSnippet = useMemo(
    () =>
      buildCodeSnippet(
        codeLang,
        draft.previewMethod,
        draft.previewUrl,
        previewHeaders.map((h) => ({ key: h.key, value: h.value })),
      ),
    [codeLang, draft.previewMethod, draft.previewUrl, previewHeaders],
  )

  const headersJson = useMemo(() => kvToJson(previewHeaders), [previewHeaders])
  const queryJson = useMemo(() => kvToJson(draft.previewQuery), [draft.previewQuery])

  const configPayload = useCallback(() => {
    const base = buildAuthConfig(form.auth_type, {
      token: configFields.token,
      tokenPrefix: configFields.tokenPrefix,
      placement: draft.placement,
      headerNameKey: configFields.headerName,
      username: configFields.username,
      password: configFields.password,
      headerName: configFields.headerName,
      headerValue: configFields.headerValue,
      oauthGrantType: configFields.oauthGrantType,
      oauthTokenUrl: configFields.oauthTokenUrl,
      oauthClientId: configFields.oauthClientId,
      oauthClientSecret: configFields.oauthClientSecret,
      oauthAccessToken: configFields.oauthAccessToken,
      jwtSecret: configFields.jwtSecret,
      jwtAlgorithm: configFields.jwtAlgorithm,
      jwtPayload: configFields.jwtPayload,
      customHeaderValue: configFields.customHeaderValue,
    }) as Record<string, unknown>
    return { ...base, linked_request_ids: linkedRequestIds }
  }, [configFields, draft.placement, form.auth_type, linkedRequestIds])

  const refreshPreview = useCallback(() => {
    const parsed = parseAuthConfig(form.auth_type, configPayload())
    setPreviewHeaders(buildPreviewHeaders(form.auth_type, draft, parsed))
  }, [configPayload, draft, form.auth_type])

  const syncFromRow = useCallback(
    (row: AuthRow) => {
      setForm({ name: row.name, auth_type: row.auth_type || 'bearer' })
      const d = loadAuthDraft(projectId, row.id, row.name)
      setDraft(d)
      const parsed = parseAuthConfig(row.auth_type, row.config)
      setConfigFields({
        token: parsed.token,
        tokenPrefix: parsed.tokenPrefix,
        headerName: parsed.headerName,
        username: parsed.username,
        password: parsed.password,
        headerValue: parsed.headerValue,
        oauthGrantType: parsed.oauthGrantType,
        oauthTokenUrl: parsed.oauthTokenUrl,
        oauthClientId: parsed.oauthClientId,
        oauthClientSecret: parsed.oauthClientSecret,
        oauthAccessToken: parsed.oauthAccessToken,
        jwtSecret: parsed.jwtSecret,
        jwtAlgorithm: parsed.jwtAlgorithm,
        jwtPayload: parsed.jwtPayload,
        customHeaderValue: parsed.customHeaderValue,
      })
      const cfg = row.config && typeof row.config === 'object' ? row.config : {}
      const ids = Array.isArray(cfg.linked_request_ids)
        ? cfg.linked_request_ids.map(Number).filter((n: number) => Number.isFinite(n))
        : []
      setLinkedRequestIds(ids)
      setPreviewResult(null)
      setTokenRevealed(false)
      setPreviewHeaders(buildPreviewHeaders(row.auth_type, d, parsed))
    },
    [projectId],
  )

  const loadLinkedRequests = useCallback(() => {
    if (selectedId == null) {
      setLinkedRequests([])
      return
    }
    setLinkedLoading(true)
    try {
      const ids = collectLinkedRequestIds(selectedId, linkedRequestIds, allRequests)
      const list = ids.map((id) => {
        const hit = allRequests.find((r) => r.id === id)
        return hit || { id, name: `接口 #${id}`, method: '—', url_path: '—' }
      })
      setLinkedRequests(list)
    } finally {
      setLinkedLoading(false)
    }
  }, [allRequests, linkedRequestIds, selectedId])

  const loadUsageRecords = useCallback(async () => {
    if (selectedId == null) {
      setUsageRecords([])
      return
    }
    const linkedIds = new Set(collectLinkedRequestIds(selectedId, linkedRequestIds, allRequests))
    if (linkedIds.size === 0) {
      setUsageRecords([])
      return
    }
    setUsageLoading(true)
    try {
      const res = await ApiAutoRunLogAPI.listRunLog({ project_id: projectId,  run_type: 'request', limit: 150 })
      const logs = unwrapArray<Record<string, unknown>>(res)
      setUsageRecords(
        logs
          .filter((row) => {
            const targetId = Number(row.target_id)
            if (!Number.isFinite(targetId) || !linkedIds.has(targetId)) return false
            const snap = row.request_snapshot
            if (snap && typeof snap === 'object' && !Array.isArray(snap)) {
              const authId = (snap as Record<string, unknown>).auth_profile_id
              if (authId != null && Number(authId) !== selectedId) return false
            }
            return true
          })
          .slice(0, 50)
          .map((row) => ({
            id: row.id,
            request_name: row.target_name || `请求 #${row.target_id}`,
            run_status: row.run_status,
            duration_ms: row.duration_ms,
            created_at: row.created_at ?? row.created_time,
            error_message: row.error_message,
          })),
      )
    } catch {
      setUsageRecords([])
    } finally {
      setUsageLoading(false)
    }
  }, [allRequests, linkedRequestIds, projectId, selectedId])

  const loadOperationLogs = useCallback(async () => {
    if (!selectedAuth) {
      setOperationLogs([])
      return
    }
    setOpLogLoading(true)
    try {
      try {
        const res = await ApiAutoAuthProfileAPI.operationLogs(projectId, selectedAuth.id)
        const logs = unwrapArray<Record<string, unknown>>(res)
        if (logs.length) {
          setOperationLogs(logs)
          return
        }
      } catch {
        /* fallback to config */
      }
      const logs = selectedAuth.config?.operation_log
      setOperationLogs(Array.isArray(logs) ? (logs as Array<Record<string, unknown>>) : [])
    } finally {
      setOpLogLoading(false)
    }
  }, [projectId, selectedAuth])

  const loadAuth = useCallback(
    async (preferId?: number | null) => {
      setLoading(true)
      try {
        const res = await ApiAutoAuthProfileAPI.listAuthProfile({ project_id: projectId })
        const list = unwrapArray<AuthRow>(res).map((row) => ({
          ...row,
          auth_type: row.auth_type || 'bearer',
          config: row.config && typeof row.config === 'object' ? row.config : {},
        }))
        setAuthList(list)
        setSelectedId((prev) => {
          const want = preferId ?? prev
          if (want != null && list.some((a) => a.id === want)) return want
          return list[0]?.id ?? null
        })
        const keepId =
          preferId != null && list.some((a) => a.id === preferId)
            ? preferId
            : list.find((a) => a.id === selectedId)?.id ?? list[0]?.id
        if (keepId != null) {
          const row = list.find((a) => a.id === keepId)
          if (row) syncFromRow(row)
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '加载鉴权失败')
        setAuthList([])
      } finally {
        setLoading(false)
      }
    },
    [projectId, selectedId, syncFromRow],
  )

  useEffect(() => {
    void loadAuth()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, reloadToken])

  useEffect(() => {
    void ApiAutoEnvironmentAPI
      .listEnvironment({ project_id: projectId })
      .then((res) => setEnvironments(unwrapArray<ApiAutoEnvironment>(res)))
      .catch(() => setEnvironments([]))
  }, [projectId, reloadToken])

  useEffect(() => {
    void ApiAutoRequestAPI
      .listRequest({ project_id: projectId })
      .then((res) =>
        setAllRequests(
          unwrapArray<LinkedRequest>(res).map((r) => ({
            ...r,
            url_path: r.url_path || r.path || '',
          })),
        ),
      )
      .catch(() => setAllRequests([]))
  }, [projectId, reloadToken])

  useEffect(() => {
    if (mainTab === 'apis') loadLinkedRequests()
    if (mainTab === 'usage') void loadUsageRecords()
    if (mainTab === 'log') void loadOperationLogs()
  }, [allRequests, linkedRequestIds, mainTab, loadLinkedRequests, loadUsageRecords, loadOperationLogs])

  useEffect(() => {
    refreshPreview()
  }, [
    configFields.token,
    configFields.tokenPrefix,
    configFields.headerName,
    configFields.headerValue,
    configFields.username,
    configFields.password,
    configFields.oauthAccessToken,
    configFields.customHeaderValue,
    draft.enabled,
    draft.placement,
    form.auth_type,
    refreshPreview,
  ])

  function selectAuth(row: AuthRow) {
    setSelectedId(row.id)
    setMainTab('config')
    syncFromRow(row)
  }

  function usageLabel(id: number) {
    if (id === selectedId && linkedCount > 0) return `使用中 ${linkedCount}`
    const d = loadAuthDraft(projectId, id)
    return d.usageCount > 0 ? `使用中 ${d.usageCount}` : ''
  }

  async function saveAuth() {
    if (!selectedAuth) return
    const name = form.name.trim()
    if (!name) {
      toast.error('请输入鉴权名称')
      return
    }
    setSaving(true)
    try {
      await ApiAutoAuthProfileAPI.updateAuthProfile(selectedAuth.id, {
        project_id: projectId,
        code: selectedAuth.code,
        name,
        auth_type: form.auth_type,
        config: configPayload(),
      })
      saveAuthDraft(projectId, selectedAuth.id, { ...draft, description: draft.description })
      toast.success('已保存')
      await loadAuth(selectedAuth.id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  async function submitCreate() {
    const name = createForm.name.trim()
    if (!name) {
      toast.error('请输入鉴权名称')
      return
    }
    setCreating(true)
    try {
      const res = await ApiAutoAuthProfileAPI.createAuthProfile({
        project_id: projectId,
        code: newAuthProfileCode(),
        name,
        auth_type: createForm.auth_type,
        config: buildAuthConfig(createForm.auth_type, { token: '' }),
      })
      const created =
        (res as { id?: number })?.id ?? (res as { data?: { id?: number } })?.data?.id ?? null
      if (created != null) {
        saveAuthDraft(projectId, created, defaultAuthDraft(name))
      }
      toast.success('已创建')
      setCreateVisible(false)
      setCreateForm({ name: 'Bearer Token', auth_type: 'bearer' })
      await loadAuth(created)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建失败')
    } finally {
      setCreating(false)
    }
  }

  function removeSelected(target?: AuthRow | null) {
    const row = target ?? selectedAuth
    if (!row) return
    confirm({
      title: '删除确认',
      content: `确定删除鉴权「${row.name}」？`,
      okType: 'danger',
      onOk: async () => {
        await ApiAutoAuthProfileAPI.deleteAuthProfile([row.id])
        toast.success('已删除')
        setSelectedId(null)
        await loadAuth()
      },
    })
  }

  async function cloneAuth(target?: AuthRow | null) {
    const row = target ?? selectedAuth
    if (!row) return
    const name = target && target.id !== selectedId ? target.name : form.name
    const authType = target && target.id !== selectedId ? target.auth_type : form.auth_type
    const config =
      target && target.id !== selectedId
        ? target.config && typeof target.config === 'object'
          ? target.config
          : {}
        : configPayload()
    try {
      const res = await ApiAutoAuthProfileAPI.createAuthProfile({
        project_id: projectId,
        code: newAuthProfileCode(),
        name: `${name}_副本`,
        auth_type: authType,
        config,
      })
      const created =
        (res as { id?: number })?.id ?? (res as { data?: { id?: number } })?.data?.id ?? null
      toast.success('已复制')
      await loadAuth(created)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '复制失败')
    }
  }

  function resolvePreviewUrl() {
    let url = draft.previewUrl.trim()
    const env =
      draft.environmentId != null
        ? environments.find((e) => e.id === draft.environmentId)
        : undefined
    const base = String(env?.base_url || '').replace(/\/$/, '')
    if (base) {
      url = url.replace(/\{\{baseUrl\}\}/gi, base)
      if (!/^https?:\/\//i.test(url)) {
        url = url.startsWith('/') ? `${base}${url}` : `${base}/${url}`
      }
    }
    return url
  }

  async function onSendPreview() {
    const url = resolvePreviewUrl()
    if (!url) {
      toast.error('请填写预览 URL')
      return
    }
    refreshPreview()
    setSending(true)
    setPreviewResult(null)
    try {
      const res = await ApiAutoToolAPI.httpPreview({
        method: draft.previewMethod,
        url,
        headers: previewHeaders.map((h) => ({ key: h.key, value: h.value })),
        query: draft.previewQuery.filter((q) => q.key.trim()),
        verify_ssl: !draft.ignoreSsl,
        timeout_sec: 30,
        auth_enabled: draft.enabled,
        auth_type: form.auth_type,
        auth_config: configPayload(),
      })
      const data = (res as HttpPreviewResult) ?? (res as { data?: HttpPreviewResult })?.data
      setPreviewResult(data || { ok: false, error: '无响应数据' })
      setPreviewSubTab('response')
      if (data?.ok) toast.success(`请求完成 HTTP ${data.status_code}`)
      else toast.error(data?.error || '请求失败')
    } catch (error) {
      setPreviewResult({ ok: false, error: error instanceof Error ? error.message : '请求失败' })
      setPreviewSubTab('response')
      toast.error(error instanceof Error ? error.message : '请求失败')
    } finally {
      setSending(false)
    }
  }

  function copyText(text: string) {
    void navigator.clipboard?.writeText(text)
    toast.success('已复制')
  }

  function renderAuthTypeFields() {
    const t = form.auth_type
    if (t === 'bearer') {
      return (
        <>
          <FormField name="Token 值">
            <div className="api-auth-secret-row">
              <Input
                type={tokenRevealed ? 'text' : 'password'}
                value={configFields.token}
                placeholder="输入 Token"
                onChange={(e) => setConfigFields((f) => ({ ...f, token: e.target.value }))}
              />
              <Button
                size="sm"
                variant="light"
                colors="neutral"
                onClick={() => setTokenRevealed((v) => !v)}
              >
                {tokenRevealed ? <IconEyeOff size={14} /> : <IconEye size={14} />}
              </Button>
              <Button
                size="sm"
                variant="light"
                colors="neutral"
                onClick={() => copyText(configFields.token)}
              >
                复制
              </Button>
            </div>
          </FormField>
          <FormField name="Token 前缀">
            <Input
              value={configFields.tokenPrefix}
              onChange={(e) => setConfigFields((f) => ({ ...f, tokenPrefix: e.target.value }))}
            />
          </FormField>
          <FormField name="放置位置">
            <Segmented
              value={draft.placement}
              options={[
                { value: 'header', label: 'Header' },
                { value: 'query', label: 'Query' },
              ]}
              onChange={(v) =>
                setDraft((d) => ({ ...d, placement: v as ApiAuthDraft['placement'] }))
              }
            />
          </FormField>
          {draft.placement === 'header' ? (
            <FormField name="Header 名称">
              <Input
                value={configFields.headerName}
                onChange={(e) => setConfigFields((f) => ({ ...f, headerName: e.target.value }))}
              />
            </FormField>
          ) : null}
        </>
      )
    }
    if (t === 'basic' || t === 'digest') {
      return (
        <>
          <FormField name="用户名">
            <Input
              value={configFields.username}
              onChange={(e) => setConfigFields((f) => ({ ...f, username: e.target.value }))}
            />
          </FormField>
          <FormField name="密码">
            <Input
              type="password"
              value={configFields.password}
              onChange={(e) => setConfigFields((f) => ({ ...f, password: e.target.value }))}
            />
          </FormField>
        </>
      )
    }
    if (t === 'apikey') {
      return (
        <>
          <FormField name="Header 名称">
            <Input
              value={configFields.headerName}
              onChange={(e) => setConfigFields((f) => ({ ...f, headerName: e.target.value }))}
            />
          </FormField>
          <FormField name="Key 值">
            <Input
              value={configFields.headerValue}
              onChange={(e) => setConfigFields((f) => ({ ...f, headerValue: e.target.value }))}
            />
          </FormField>
        </>
      )
    }
    if (t === 'oauth2') {
      return (
        <>
          <FormField name="授权模式">
            <Select
              value={configFields.oauthGrantType}
              onValueChange={(v) => setConfigFields((f) => ({ ...f, oauthGrantType: v }))}
              items={[
                { id: 'password', label: '密码模式', value: 'password' },
                { id: 'client_credentials', label: '客户端凭证', value: 'client_credentials' },
              ]}
            />
          </FormField>
          <FormField name="Token URL">
            <Input
              value={configFields.oauthTokenUrl}
              onChange={(e) => setConfigFields((f) => ({ ...f, oauthTokenUrl: e.target.value }))}
            />
          </FormField>
          <FormField name="Client ID">
            <Input
              value={configFields.oauthClientId}
              onChange={(e) => setConfigFields((f) => ({ ...f, oauthClientId: e.target.value }))}
            />
          </FormField>
          <FormField name="Client Secret">
            <Input
              type="password"
              value={configFields.oauthClientSecret}
              onChange={(e) =>
                setConfigFields((f) => ({ ...f, oauthClientSecret: e.target.value }))
              }
            />
          </FormField>
          {configFields.oauthGrantType === 'password' ? (
            <>
              <FormField name="用户名">
                <Input
                  value={configFields.username}
                  onChange={(e) => setConfigFields((f) => ({ ...f, username: e.target.value }))}
                />
              </FormField>
              <FormField name="密码">
                <Input
                  type="password"
                  value={configFields.password}
                  onChange={(e) => setConfigFields((f) => ({ ...f, password: e.target.value }))}
                />
              </FormField>
            </>
          ) : null}
          <FormField name="Access Token">
            <Input
              type="password"
              value={configFields.oauthAccessToken}
              onChange={(e) =>
                setConfigFields((f) => ({ ...f, oauthAccessToken: e.target.value }))
              }
            />
          </FormField>
        </>
      )
    }
    if (t === 'jwt') {
      return (
        <>
          <FormField name="算法">
            <Select
              value={configFields.jwtAlgorithm}
              onValueChange={(v) => setConfigFields((f) => ({ ...f, jwtAlgorithm: v }))}
              items={[
                { id: 'HS256', label: 'HS256', value: 'HS256' },
                { id: 'HS384', label: 'HS384', value: 'HS384' },
                { id: 'RS256', label: 'RS256', value: 'RS256' },
              ]}
            />
          </FormField>
          <FormField name="Secret">
            <Input
              type="password"
              value={configFields.jwtSecret}
              onChange={(e) => setConfigFields((f) => ({ ...f, jwtSecret: e.target.value }))}
            />
          </FormField>
          <FormField name="Payload">
            <CodeEditor
              value={configFields.jwtPayload}
              language="json"
              minHeight={160}
              onChange={(v) => setConfigFields((f) => ({ ...f, jwtPayload: v }))}
            />
          </FormField>
          <FormField name="JWT Token">
            <Input
              type="password"
              value={configFields.token}
              onChange={(e) => setConfigFields((f) => ({ ...f, token: e.target.value }))}
            />
          </FormField>
        </>
      )
    }
    if (t === 'custom') {
      return (
        <FormField name="Header 值">
          <Input
            value={configFields.customHeaderValue}
            onChange={(e) =>
              setConfigFields((f) => ({ ...f, customHeaderValue: e.target.value }))
            }
          />
        </FormField>
      )
    }
    if (t !== 'none') return <div className="api-auth-panel-hint">请配置鉴权参数</div>
    return null
  }

  function renderConfigBlock() {
    return (
      <section className="api-auth-block">
        <h4 className="api-auth-block__title">配置方式</h4>
        <Segmented
          className="api-auth-source-group"
          value={draft.configSource}
          options={CONFIG_SOURCE_OPTIONS}
          onChange={(v) =>
            setDraft((d) => ({ ...d, configSource: v as ApiAuthDraft['configSource'] }))
          }
        />
        <div className="api-auth-block__form">
          {renderAuthTypeFields()}
          <FormField name="参数位置">
            <Segmented
              value={draft.paramPosition}
              options={[
                { value: 'header', label: '请求头' },
                { value: 'query', label: '请求参数' },
              ]}
              onChange={(v) =>
                setDraft((d) => ({ ...d, paramPosition: v as ApiAuthDraft['paramPosition'] }))
              }
            />
          </FormField>
          <FormField name="忽略证书校验">
            <Switch
              checked={draft.ignoreSsl}
              onCheckedChange={(checked) => setDraft((d) => ({ ...d, ignoreSsl: checked === true }))}
            />
          </FormField>
          <FormField name="启用状态">
            <div>
              <Switch
                checked={draft.enabled}
                onCheckedChange={(checked) =>
                  setDraft((d) => ({ ...d, enabled: checked === true }))
                }
              />
              <p className="api-auth-hint">关闭后，该鉴权不会在请求中生效</p>
            </div>
          </FormField>
          <FormField name="备注">
            <Textarea
              rows={2}
              value={draft.remarks}
              onChange={(e) => setDraft((d) => ({ ...d, remarks: e.target.value }))}
            />
          </FormField>
        </div>
      </section>
    )
  }

  function renderPreviewBlock() {
    return (
      <section className="api-auth-block api-auth-preview-block">
        <h4 className="api-auth-block__title">请求预览</h4>
        <div className="api-auth-preview-url">
          <Select
            className="api-auth-method-select"
            value={draft.previewMethod}
            onValueChange={(v) => setDraft((d) => ({ ...d, previewMethod: v }))}
            items={METHOD_ITEMS}
          />
          <Input
            className="api-auth-preview-url__input"
            value={draft.previewUrl}
            placeholder="https://..."
            onChange={(e) => setDraft((d) => ({ ...d, previewUrl: e.target.value }))}
          />
          <Button size="sm" colors="primary" loading={sending} onClick={() => void onSendPreview()}>
            发送请求
          </Button>
        </div>
        <div className="api-auth-preview-subtabs">
          {previewSubTabs.map((st) => (
            <button
              key={st.key}
              type="button"
              className={`api-auth-preview-subtab${previewSubTab === st.key ? ' active' : ''}`}
              onClick={() => setPreviewSubTab(st.key)}
            >
              {st.label}
            </button>
          ))}
        </div>
        {previewSubTab === 'headers' ? (
          <KvRowsEditor
            value={headersJson}
            onChange={(v) => setPreviewHeaders(jsonToKv(v))}
            showEnabled={false}
            keyLabel="Header 名称"
            valueLabel="Header 值"
          />
        ) : previewSubTab === 'params' ? (
          <KvRowsEditor
            value={queryJson}
            onChange={(v) => setDraft((d) => ({ ...d, previewQuery: jsonToKv(v) }))}
            showEnabled={false}
            keyLabel="参数名"
            valueLabel="参数值"
          />
        ) : !previewResult ? (
          <div className="api-auth-panel-hint">点击「发送请求」查看返回结果</div>
        ) : (
          <>
            <div className="api-auth-response-meta">
              <Tag size="sm" bordered colors={previewResult.ok ? 'secondary' : 'danger'}>
                {previewResult.ok ? previewResult.status_code : '失败'}
              </Tag>
              {previewResult.duration_ms != null ? <span>{previewResult.duration_ms} ms</span> : null}
              {previewResult.request_url ? (
                <span className="api-auth-response-url">{previewResult.request_url}</span>
              ) : null}
            </div>
            <CodeEditor
              readOnly
              value={formatPreviewBody(previewResult)}
              language={guessCodeLanguage(formatPreviewBody(previewResult), 'plaintext')}
              minHeight={240}
              className="app-code-editor--fill"
            />
          </>
        )}
        <h4 className="api-auth-block__title api-auth-code-title">代码示例</h4>
        <div className="api-auth-code-tabs">
          {CODE_LANGS.map((lang) => (
            <button
              key={lang}
              type="button"
              className={`api-auth-code-tab${codeLang === lang ? ' active' : ''}`}
              onClick={() => setCodeLang(lang)}
            >
              {lang}
            </button>
          ))}
          <Button
            size="sm"
            variant="light"
            colors="neutral"
            className="api-auth-code-copy"
            onClick={() => copyText(codeSnippet)}
          >
            复制
          </Button>
        </div>
        <CodeEditor
          readOnly
          value={codeSnippet}
          language={
            codeLang === 'JavaScript'
              ? 'javascript'
              : codeLang === 'Python'
                ? 'python'
                : 'plaintext'
          }
          minHeight={280}
          className="app-code-editor--fill"
        />
      </section>
    )
  }

  return (
    <div className="api-auth-page">
      <div className="api-auth-workbench">
        <aside className="studio-aside api-auth-aside">
          <div className="api-auth-aside__head">
            <span className="api-auth-aside__title">鉴权管理</span>
            <Button size="sm" colors="primary" onClick={() => setCreateVisible(true)}>
              + 新建鉴权
            </Button>
          </div>
          <div className="aside-toolbar">
            <AsideSearch value={authSearch} onChange={setAuthSearch} placeholder="搜索鉴权" />
          </div>
          <div className="api-auth-list-scroll">
            {loading ? (
              <div className="api-auth-list-hint">加载中…</div>
            ) : !filteredList.length ? (
              <div className="api-auth-list-hint">暂无鉴权配置</div>
            ) : (
              <ul className="api-auth-list">
                {filteredList.map((item) => {
                  const meta = authTypeMeta(item.auth_type)
                  const usage = usageLabel(item.id)
                  return (
                    <li
                      key={item.id}
                      className={`api-auth-item${selectedId === item.id ? ' active' : ''}`}
                      onClick={() => selectAuth(item)}
                    >
                      <div className="api-auth-item__main">
                        <div className="api-auth-item__row">
                          <span className="api-auth-item__name">{item.name}</span>
                          <Tag size="sm" bordered colors={tagColorFor(item.auth_type)}>
                            {meta.tag}
                          </Tag>
                        </div>
                        {usage ? <span className="api-auth-item__usage">{usage}</span> : null}
                      </div>
                      <Popover
                        open={itemMenuId === item.id}
                        onOpenChange={(next) => setItemMenuId(next ? item.id : null)}
                        modal={false}
                        align="end"
                        trigger={
                          <span
                            className="api-auth-item__more"
                            role="button"
                            tabIndex={0}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                          >
                            <IconDots size={14} />
                          </span>
                        }
                      >
                        <div className="tree-node-menu" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              setItemMenuId(null)
                              selectAuth(item)
                              void cloneAuth(item)
                            }}
                          >
                            克隆
                          </button>
                          <button
                            type="button"
                            className="is-danger"
                            onClick={() => {
                              setItemMenuId(null)
                              removeSelected(item)
                            }}
                          >
                            删除
                          </button>
                        </div>
                      </Popover>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <div className="api-auth-aside__foot">
            <span className="api-auth-bin" title="敬请期待">
              <IconTrash size={14} /> 回收站
            </span>
          </div>
        </aside>

        <main className={`api-auth-detail${!selectedAuth ? ' is-empty' : ''}`}>
          {!selectedAuth ? (
            <StudioEmptyTip>请选择左侧鉴权查看详情</StudioEmptyTip>
          ) : (
            <>
              <header className="api-auth-detail__head">
                <div className="api-auth-detail__head-main">
                  <div className="api-auth-detail__title-row">
                    <h2 className="api-auth-detail__title">鉴权详情</h2>
                    <Select
                      className="api-auth-env-select"
                      value={draft.environmentId != null ? String(draft.environmentId) : 'none'}
                      onValueChange={(v) =>
                        setDraft((d) => ({
                          ...d,
                          environmentId: v !== 'none' ? Number(v) : null,
                        }))
                      }
                      items={envItems}
                    />
                    {draft.enabled ? (
                      <Tag size="sm" bordered colors="secondary">
                        使用中
                      </Tag>
                    ) : (
                      <Tag size="sm" bordered colors="neutral">
                        已停用
                      </Tag>
                    )}
                  </div>
                  <div className="api-auth-meta-form">
                    <FormField name="鉴权名称" required>
                      <Input
                        value={form.name}
                        maxLength={120}
                        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      />
                    </FormField>
                    <FormField name="鉴权类型" required>
                      <Select
                        value={form.auth_type}
                        items={AUTH_TYPE_ITEMS}
                        onValueChange={(v) => {
                          setForm((f) => ({ ...f, auth_type: v }))
                        }}
                      />
                    </FormField>
                    <FormField name="描述">
                      <Textarea
                        rows={2}
                        value={draft.description}
                        placeholder="简要说明鉴权用途"
                        onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                      />
                    </FormField>
                  </div>
                </div>
                <div className="api-auth-detail__actions">
                  <Button
                    size="sm"
                    variant="bordered"
                    colors="neutral"
                    onClick={() => void cloneAuth()}
                  >
                    <IconCopy size={14} />
                    克隆
                  </Button>
                  <Button size="sm" variant="bordered" colors="danger" onClick={() => removeSelected()}>
                    删除
                  </Button>
                  <Button size="sm" colors="primary" loading={saving} onClick={() => void saveAuth()}>
                    保存
                  </Button>
                </div>
              </header>

              <StudioSubTabs
                items={mainTabs}
                active={mainTab}
                onChange={setMainTab}
                className="api-auth-detail__tabs"
                tabClassName="api-auth-tab"
              />

              <div className="api-auth-detail__scroll">
                {mainTab === 'config' ? (
                  <div className="api-auth-config-grid">
                    {renderConfigBlock()}
                    {renderPreviewBlock()}
                  </div>
                ) : mainTab === 'preview' ? (
                  <div className="api-auth-config-grid">{renderPreviewBlock()}</div>
                ) : mainTab === 'apis' ? (
                  <section className="api-auth-block api-auth-linked">
                    <div className="api-col-apis-toolbar">
                      <Select
                        className="api-auth-add-req-select"
                        value={addRequestId}
                        onValueChange={(v) => {
                          if (!v || v === 'none') return
                          const id = Number(v)
                          if (!linkedRequestIds.includes(id)) {
                            setLinkedRequestIds((prev) => [...prev, id])
                          }
                          setAddRequestId('none')
                        }}
                        items={[
                          { id: 'none', label: '添加关联接口', value: 'none' },
                          ...allRequests
                            .filter((r) => !linkedRequestIds.includes(r.id))
                            .map((r) => ({
                              id: String(r.id),
                              label: `${r.method || 'GET'} ${r.name || `#${r.id}`}`,
                              value: String(r.id),
                            })),
                        ]}
                      />
                    </div>
                    {linkedLoading ? (
                      <div className="api-auth-panel-hint">加载关联接口…</div>
                    ) : (
                      <div className="api-workbench-table-host">
                        <AppTable
                          rowKey="id"
                          dataSource={linkedRequests}
                          pagination={false}
                          columns={[
                            { title: '接口名称', dataIndex: 'name', ellipsis: true },
                            { title: '方式', dataIndex: 'method', width: 80 },
                            {
                              title: '路径',
                              dataIndex: 'url_path',
                              ellipsis: true,
                              render: (v: string, row: LinkedRequest) => v || row.path || '—',
                            },
                            {
                              title: '操作',
                              key: 'operation',
                              width: 56,
                              align: 'center',
                              ellipsis: false,
                              columnSetting: false,
                              render: (_: unknown, row: LinkedRequest) => (
                                <TableActionIcon
                                  icon={<IconTrash size={16} />}
                                  label="删除"
                                  colors="danger"
                                  onClick={() =>
                                    setLinkedRequestIds((prev) => prev.filter((x) => x !== row.id))
                                  }
                                />
                              ),
                            },
                          ]}
                        />
                      </div>
                    )}
                    <p className="tab-hint">保存后关联关系写入鉴权配置。</p>
                  </section>
                ) : mainTab === 'usage' ? (
                  <section className="api-auth-block">
                    {usageLoading ? (
                      <div className="api-auth-panel-hint">加载使用记录…</div>
                    ) : (
                      <div className="api-workbench-table-host">
                        <AppTable
                          rowKey="id"
                          dataSource={usageRecords}
                          pagination={false}
                          columns={[
                            { title: '接口', dataIndex: 'request_name', ellipsis: true },
                            { title: '状态', dataIndex: 'run_status', width: 88 },
                            { title: '耗时ms', dataIndex: 'duration_ms', width: 88 },
                            { title: '时间', dataIndex: 'created_at', width: 160 },
                            { title: '错误', dataIndex: 'error_message', ellipsis: true },
                          ]}
                        />
                      </div>
                    )}
                  </section>
                ) : (
                  <section className="api-auth-block">
                    {opLogLoading ? (
                      <div className="api-auth-panel-hint">加载操作日志…</div>
                    ) : (
                      <div className="api-workbench-table-host">
                        <AppTable
                          rowKey="id"
                          dataSource={operationLogs.map((row, i) => ({
                            ...row,
                            id: row.id ?? `log-${i}`,
                          }))}
                          pagination={false}
                          columns={[
                            { title: '操作', dataIndex: 'action', ellipsis: true },
                            { title: '操作人', dataIndex: 'operator', width: 100 },
                            { title: '时间', dataIndex: 'created_at', width: 160 },
                            { title: '详情', dataIndex: 'detail', ellipsis: true },
                          ]}
                        />
                      </div>
                    )}
                  </section>
                )}
              </div>

              <footer className="api-auth-detail__foot">
                <p>提示：鉴权将自动应用到关联接口的请求中；修改后请点击保存按钮。</p>
              </footer>
            </>
          )}
        </main>
      </div>

      <Dialog
        open={createVisible}
        onOpenChange={setCreateVisible}
        title="新建鉴权"
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" loading={creating} onClick={() => void submitCreate()}>
              创建
            </Button>
          </div>
        }
      >
        <div className="api-workbench__form">
          <FormField name="鉴权名称" required>
            <Input
              value={createForm.name}
              maxLength={120}
              onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
            />
          </FormField>
          <FormField name="鉴权类型" required>
            <Select
              value={createForm.auth_type}
              items={AUTH_TYPE_ITEMS}
              onValueChange={(v) => setCreateForm((f) => ({ ...f, auth_type: v }))}
            />
          </FormField>
          <p className="api-auth-hint">编码将自动生成：AUTH-时间戳</p>
        </div>
      </Dialog>
    </div>
  )
}
