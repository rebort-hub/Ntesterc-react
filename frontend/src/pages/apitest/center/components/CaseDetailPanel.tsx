import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoCollectionAPI, ApiAutoEnvironmentAPI, ApiAutoRequestAPI, ApiAutoRunLogAPI, ApiAutoTestCaseAPI } from '@/api/apitest'
import { Button } from '@ntestercui/Button'
import { IconTrash, IconX } from '@tabler/icons-react'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import CodeEditor, { JsonCodeEditor, guessCodeLanguage, type CodeEditorLanguage } from '@/components/core/editors/CodeEditor'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { TableActionIcon } from '@/components/business/TableActions'
import { AppTable } from '@/components/core/tables'
import type { ApiAutoEnvironment } from '@/api/apitest/types'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { CASE_STATUS_OPTIONS } from '../../constants'
import { unwrapArray } from '../../utils'
import {
  BODY_FORM_TYPE_OPTIONS,
  PARAM_TYPE_OPTIONS,
  RAW_CONTENT_TYPE_OPTIONS,
  normalizeRawContentType,
} from '../../utils/requestStudioHelpers'
import {
  consumeLegacyCaseDraft,
  defaultDraft,
  draftFromCaseConfig,
  draftToCaseConfig,
  emptyExtractRow,
  emptyStepRow,
  kvJsonToParamRows,
  paramRowsToKvJson,
  type ApiCaseDraft,
  type CaseAssertType,
  type CaseBodyType,
  type CaseExecResult,
} from '../../utils/useApiCaseDraft'
import { unwrapRunSummary } from '../../utils/runResultUtils'
import { KvRowsEditor, MethodChip, MethodSelect, StudioEmptyTip, StudioSubTabs } from './studio'

const FOLDER_ROOT = -1

const MAIN_TABS = [
  { key: 'detail', label: '用例详情' },
  { key: 'steps', label: '测试步骤' },
  { key: 'apis', label: '关联接口' },
  { key: 'scenes', label: '关联场景' },
  { key: 'history', label: '执行历史' },
] as const

const REQUEST_SUB_TABS = [
  { key: 'params', label: 'Params' },
  { key: 'body', label: 'Body' },
  { key: 'headers', label: 'Headers' },
  { key: 'cookies', label: 'Cookies' },
  { key: 'auth', label: 'Auth' },
  { key: 'pre', label: '前置操作' },
  { key: 'post', label: '后置操作' },
  { key: 'keyword', label: 'Keyword' },
  { key: 'python', label: 'Python' },
  { key: 'settings', label: '设置' },
]

const EXPECT_SUB_TABS = [
  { key: 'body', label: 'Body' },
  { key: 'headers', label: 'Headers' },
  { key: 'status', label: '状态码' },
]

const BODY_TYPES: { value: CaseBodyType; label: string }[] = [
  { value: 'none', label: 'none' },
  { value: 'form-data', label: 'form-data' },
  { value: 'x-www-form-urlencoded', label: 'x-www-form-urlencoded' },
  { value: 'raw', label: 'raw' },
  { value: 'binary', label: 'binary' },
  { value: 'graphql', label: 'GraphQL' },
]

const ASSERT_TYPES: { value: CaseAssertType; label: string }[] = [
  { value: 'json', label: 'JSON 断言' },
  { value: 'json_schema', label: 'JSON Schema' },
  { value: 'contains', label: '响应内容包含' },
  { value: 'equals', label: '响应内容等于' },
  { value: 'script', label: '自定义脚本' },
]

const ASSERT_BODY_FORM: Record<
  CaseAssertType,
  { placeholder: string; hint?: string; showExtract: boolean; rows: number }
> = {
  json: {
    placeholder: '预期响应 JSON',
    hint: '对比响应 JSON 与期望值（键值一致即通过）',
    showExtract: true,
    rows: 12,
  },
  json_schema: {
    placeholder: '{\n  "type": "object",\n  "properties": {\n    "code": { "type": "number" }\n  },\n  "required": ["code"]\n}',
    hint: '输入 JSON Schema，响应体将按 Schema 校验',
    showExtract: true,
    rows: 12,
  },
  contains: {
    placeholder: '期望响应体包含的文本片段',
    hint: '响应体文本中包含以下内容即通过',
    showExtract: false,
    rows: 8,
  },
  equals: {
    placeholder: '期望响应体完整内容',
    hint: '响应体与以下内容完全一致即通过',
    showExtract: false,
    rows: 8,
  },
  script: {
    placeholder: '# ctx 包含 response / status_code 等\n# 返回 True 或设置 ctx["passed"] = True\npass',
    hint: '自定义 Python 断言脚本',
    showExtract: false,
    rows: 14,
  },
}

function renderExtractPanel(draft: ApiCaseDraft, patchDraft: (patch: Partial<ApiCaseDraft>) => void) {
  return (
    <div>
      <div className="case-extract-grid__head">
        <span>提取参数</span>
        <Button
          size="sm"
          variant="light"
          colors="primary"
          onClick={() => patchDraft({ extractRows: [...draft.extractRows, emptyExtractRow()] })}
        >
          + 提取参数
        </Button>
      </div>
      {draft.extractRows.map((row, index) => (
        <div key={row.id} className="case-extract-row">
          <Input
            size="sm"
            placeholder="参数名"
            value={row.name}
            onChange={(e) => {
              const next = [...draft.extractRows]
              next[index] = { ...row, name: e.target.value }
              patchDraft({ extractRows: next })
            }}
          />
          <Input
            size="sm"
            placeholder="$.data.token"
            value={row.expr}
            onChange={(e) => {
              const next = [...draft.extractRows]
              next[index] = { ...row, expr: e.target.value }
              patchDraft({ extractRows: next })
            }}
          />
          <Button
            size="sm"
            variant="light"
            colors="danger"
            disabled={draft.extractRows.length <= 1}
            onClick={() => patchDraft({ extractRows: draft.extractRows.filter((_, i) => i !== index) })}
          >
            删
          </Button>
        </div>
      ))}
    </div>
  )
}

export interface CaseDetailRow {
  id: number
  name: string
  code?: string
  method?: string
  api_path?: string
  priority?: string
  case_status?: string
  status?: string
  folder_id?: number | null
  request_id?: number | null
  remark?: string | null
  description?: string | null
  tags?: string[]
  owner?: string
  creator_id?: string
  updated_at?: string
  created_time?: string
  case_config?: Record<string, unknown> | null
}

interface FolderRow {
  id: number
  name?: string
}

interface RequestRow {
  id: number
  name?: string
  method?: string
  path?: string
}

interface CollectionRow {
  id: number
  name?: string
  case_links?: number[]
}

interface HistoryLogRow {
  id: number
  run_status?: string
  duration_ms?: number
  created_time?: string
  error_message?: string
  response_snapshot?: unknown
}

interface CaseFormState {
  name: string
  folder_id: number
  api_path: string
  method: string
  priority: string
  status: string
  tags: string[]
  description: string
}

function formatDateTime(v?: string) {
  if (!v) return '—'
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return v
  return d.toLocaleString()
}

function SegmentedRadio<T extends string>({
  value,
  options,
  onChange,
  className = '',
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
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

export function CaseDetailPanel({
  className = '',
  projectId,
  caseRow,
  folders,
  onClose,
  onMutated,
}: {
  className?: string
  projectId: number
  caseRow: CaseDetailRow | null
  folders: FolderRow[]
  onClose?: () => void
  onMutated?: () => void
}) {
  const [mainTab, setMainTab] = useState<(typeof MAIN_TABS)[number]['key']>('detail')
  const [form, setForm] = useState<CaseFormState>({
    name: '',
    folder_id: FOLDER_ROOT,
    api_path: '/',
    method: 'GET',
    priority: 'P2',
    status: 'draft',
    tags: [],
    description: '',
  })
  const [draft, setDraft] = useState<ApiCaseDraft>(defaultDraft())
  const [saving, setSaving] = useState(false)
  const [sending, setSending] = useState(false)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [lastResponse, setLastResponse] = useState('')
  const [httpRequestId, setHttpRequestId] = useState<number | null>(null)
  const [prevLinkedCollectionIds, setPrevLinkedCollectionIds] = useState<number[]>([])
  const [requests, setRequests] = useState<RequestRow[]>([])
  const [collections, setCollections] = useState<CollectionRow[]>([])
  const [environments, setEnvironments] = useState<ApiAutoEnvironment[]>([])
  const [historyLogs, setHistoryLogs] = useState<HistoryLogRow[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [addLinkedRequestId, setAddLinkedRequestId] = useState('none')
  const [addSceneId, setAddSceneId] = useState('none')
  const [runResultOpen, setRunResultOpen] = useState(false)
  const [runSummary, setRunSummary] = useState<ReturnType<typeof unwrapRunSummary> | null>(null)

  const creatorLabel = useMemo(() => {
    if (!caseRow) return '—'
    const owner = String(caseRow.owner || '').trim()
    if (owner) return owner
    const cid = String(caseRow.creator_id || '').trim()
    return cid ? cid.slice(0, 8) : '—'
  }, [caseRow])

  const updatedLabel = useMemo(
    () => formatDateTime(caseRow?.updated_at || caseRow?.created_time),
    [caseRow],
  )

  const patchDraft = useCallback((patch: Partial<ApiCaseDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
  }, [])

  const patchForm = useCallback(<K extends keyof CaseFormState>(key: K, value: CaseFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }, [])

  const syncFromRow = useCallback((row: CaseDetailRow) => {
    setForm({
      name: String(row.name || ''),
      folder_id: row.folder_id != null && row.folder_id > 0 ? Number(row.folder_id) : FOLDER_ROOT,
      api_path: String(row.api_path || '/'),
      method: String(row.method || 'GET').toUpperCase(),
      priority: String(row.priority || 'P2'),
      status: String(row.case_status || row.status || 'draft'),
      tags: Array.isArray(row.tags) ? [...row.tags] : [],
      description: String(row.description || row.remark || ''),
    })
  }, [])

  useEffect(() => {
    setMainTab('detail')
    if (!caseRow?.id) {
      setDraft(defaultDraft())
      setLastResponse('')
      setHttpRequestId(null)
      return
    }
    syncFromRow(caseRow)
    let cancelled = false
    async function loadDetail() {
      setLoadingDetail(true)
      try {
        const res = await ApiAutoTestCaseAPI.detailTestCase(caseRow!.id)
        const data = ((res as { data?: Record<string, unknown> })?.data ?? res) as Record<string, unknown>
        if (cancelled) return
        const rid = data.request_id ?? data.http_request_id
        setHttpRequestId(rid != null ? Number(rid) : null)
        const cfg = data.case_config as Record<string, unknown> | null | undefined
        let nextDraft: ApiCaseDraft
        if (cfg && typeof cfg === 'object' && Object.keys(cfg).length) {
          nextDraft = draftFromCaseConfig(cfg)
        } else {
          const legacy = consumeLegacyCaseDraft(projectId, caseRow!.id)
          nextDraft = legacy || defaultDraft()
        }
        const primaryId = rid != null ? Number(rid) : null
        if (primaryId && !nextDraft.linked_request_ids.includes(primaryId)) {
          nextDraft = { ...nextDraft, linked_request_ids: [primaryId, ...nextDraft.linked_request_ids] }
        }
        const normalizedRawType = normalizeRawContentType(nextDraft.rawContentType)
        if (normalizedRawType !== nextDraft.rawContentType) {
          nextDraft = { ...nextDraft, rawContentType: normalizedRawType }
        }
        setDraft(nextDraft)
        setPrevLinkedCollectionIds([...nextDraft.linked_collection_ids])
        setForm({
          name: String(data.name || caseRow!.name || ''),
          folder_id:
            data.folder_id != null && Number(data.folder_id) > 0
              ? Number(data.folder_id)
              : FOLDER_ROOT,
          api_path: String(data.api_path || caseRow!.api_path || '/'),
          method: String(data.method || caseRow!.method || 'GET').toUpperCase(),
          priority: String(data.priority || caseRow!.priority || 'P2'),
          status: String(data.case_status || data.status || caseRow!.case_status || 'draft'),
          tags: Array.isArray(data.tags) ? (data.tags as string[]) : caseRow!.tags || [],
          description: String(data.remark || data.description || caseRow!.remark || ''),
        })
      } catch {
        if (!cancelled) {
          setDraft(consumeLegacyCaseDraft(projectId, caseRow!.id) || defaultDraft())
        }
      } finally {
        if (!cancelled) setLoadingDetail(false)
      }
    }
    void loadDetail()
    return () => {
      cancelled = true
    }
  }, [caseRow?.id, projectId, syncFromRow])

  useEffect(() => {
    void (async () => {
      try {
        const [reqRes, colRes, envRes] = await Promise.all([
          ApiAutoRequestAPI.listRequest({ project_id: projectId }),
          ApiAutoCollectionAPI.listCollection({ project_id: projectId }),
          ApiAutoEnvironmentAPI.listEnvironment({ project_id: projectId }),
        ])
        const rows = unwrapArray<{ id: number; name?: string; method?: string; path?: string; url_path?: string }>(
          reqRes,
        )
        setRequests(rows.map((r) => ({ id: r.id, name: r.name, method: r.method, path: r.path || r.url_path })))
        setCollections(unwrapArray<CollectionRow>(colRes))
        setEnvironments(unwrapArray<ApiAutoEnvironment>(envRes))
      } catch {
        setRequests([])
        setCollections([])
        setEnvironments([])
      }
    })()
  }, [projectId])

  useEffect(() => {
    if (!caseRow?.case_config || typeof caseRow.case_config !== 'object') return
    const next = draftFromCaseConfig(caseRow.case_config).execResult
    setDraft((prev) => (prev.execResult === next ? prev : { ...prev, execResult: next }))
  }, [caseRow?.id, caseRow?.case_config])

  useEffect(() => {
    if (!caseRow?.id) return
    const fromCollections = collections
      .filter((c) => Array.isArray(c.case_links) && c.case_links.includes(caseRow.id))
      .map((c) => c.id)
    if (!fromCollections.length) return
    setDraft((prev) => {
      const merged = [...new Set([...prev.linked_collection_ids, ...fromCollections])]
      if (merged.length === prev.linked_collection_ids.length) return prev
      return { ...prev, linked_collection_ids: merged }
    })
  }, [caseRow?.id, collections])

  useEffect(() => {
    if (!caseRow?.id || mainTab !== 'history') return
    setHistoryLoading(true)
    void (async () => {
      try {
        const res = await ApiAutoRunLogAPI.listRunLog({ project_id: projectId, 
          run_type: 'test_case',
          target_id: caseRow.id,
          limit: 50,
        })
        setHistoryLogs(unwrapArray<HistoryLogRow>(res))
      } catch {
        setHistoryLogs([])
      } finally {
        setHistoryLoading(false)
      }
    })()
  }, [caseRow?.id, mainTab, projectId])

  async function syncCollectionLinks(caseId: number, nextIds: number[], prevIds: number[]) {
    const toTouch = [...new Set([...nextIds, ...prevIds])]
    for (const cid of toTouch) {
      const col = collections.find((c) => c.id === cid)
      if (!col) continue
      let links = Array.isArray(col.case_links) ? [...col.case_links] : []
      const shouldLink = nextIds.includes(cid)
      const has = links.includes(caseId)
      if (shouldLink && !has) links.push(caseId)
      if (!shouldLink && has) links = links.filter((x) => x !== caseId)
      if (shouldLink === has) continue
      await ApiAutoCollectionAPI.updateCollection(cid, {
        project_id: projectId,
        name: col.name || `集合 ${cid}`,
        case_links: links,
      })
    }
  }

  async function saveAll() {
    if (!caseRow?.id) return
    const name = form.name.trim()
    if (!name) {
      toast.warning('请输入用例名称')
      return
    }
    setSaving(true)
    try {
      const fid = form.folder_id === FOLDER_ROOT ? null : form.folder_id
      const primaryRequestId = httpRequestId ?? draft.linked_request_ids[0] ?? null
      const linkedRequestIds = primaryRequestId
        ? [...new Set([primaryRequestId, ...draft.linked_request_ids])]
        : [...draft.linked_request_ids]
      const nextDraft = { ...draft, linked_request_ids: linkedRequestIds }
      await ApiAutoTestCaseAPI.updateTestCase(caseRow.id, {
        project_id: projectId,
        name,
        folder_id: fid,
        api_path: form.api_path?.trim() || '/',
        method: form.method,
        priority: form.priority,
        case_status: form.status,
        remark: form.description.trim() || undefined,
        request_id: primaryRequestId,
        case_config: draftToCaseConfig(nextDraft),
      })
      await syncCollectionLinks(caseRow.id, nextDraft.linked_collection_ids, prevLinkedCollectionIds)
      setDraft(nextDraft)
      setPrevLinkedCollectionIds([...nextDraft.linked_collection_ids])
      toast.success('已保存')
      onMutated?.()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  async function onSend() {
    if (!caseRow?.id) return
    if (!draft.envId && !/^https?:\/\//i.test(form.api_path)) {
      toast.warning('请选择执行环境，或填写完整 URL')
      return
    }
    setSending(true)
    setLastResponse('')
    try {
      const res = await ApiAutoTestCaseAPI.runTestCase(caseRow.id, {
        environment_id: draft.envId ?? undefined,
      })
      const summary = unwrapRunSummary(res)
      setRunSummary(summary)
      setRunResultOpen(true)
      const passed = Boolean(summary.passed)
      patchDraft({ execResult: passed ? 'passed' : 'failed' })
      setLastResponse(JSON.stringify(res, null, 2))
      toast[passed ? 'success' : 'warning'](passed ? '用例执行通过' : '用例执行未通过')
      onMutated?.()
    } catch (error) {
      patchDraft({ execResult: 'failed' })
      onMutated?.()
      toast.error(error instanceof Error ? error.message : '执行失败')
    } finally {
      setSending(false)
    }
  }

  async function emitCopy() {
    if (!caseRow?.id) return
    try {
      const res = await ApiAutoTestCaseAPI.createTestCase({
        project_id: projectId,
        name: `${form.name.trim() || caseRow.name}_副本`,
        method: form.method,
        api_path: form.api_path,
        priority: form.priority,
        case_status: form.status,
        folder_id: form.folder_id === FOLDER_ROOT ? null : form.folder_id,
        remark: form.description || undefined,
        case_config: draftToCaseConfig(draft),
      })
      const id = (res as { id?: number })?.id ?? (res as { data?: { id?: number } })?.data?.id
      toast.success(id != null ? `已复制为 #${id}` : '已复制')
      onMutated?.()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '复制失败')
    }
  }

  function emitDelete() {
    if (!caseRow?.id) return
    confirm({
      title: '删除用例',
      content: `确认删除「${form.name || caseRow.name}」？`,
      onOk: async () => {
        await ApiAutoTestCaseAPI.deleteTestCase([caseRow.id])
        toast.success('已删除')
        onClose?.()
        onMutated?.()
      },
    })
  }

  if (!caseRow) {
    return (
      <div className={`case-detail api-case-detail-pane is-empty ${className}`.trim()}>
        <StudioEmptyTip>请在左侧选择目录，并在列表中点击用例查看详情</StudioEmptyTip>
      </div>
    )
  }

  const folderItems = [
    { id: String(FOLDER_ROOT), label: '未归类', value: String(FOLDER_ROOT) },
    ...folders.map((f) => ({
      id: String(f.id),
      label: f.name || `目录 ${f.id}`,
      value: String(f.id),
    })),
  ]

  return (
    <div className={`case-detail api-case-detail-pane ${className}`.trim()}>
      <header className="case-detail__head">
        {onClose ? (
          <button
            type="button"
            className="workbench-detail-close"
            aria-label="关闭详情"
            onClick={onClose}
          >
            <IconX size={18} />
          </button>
        ) : null}
        <h3 className="case-detail__title" title={form.name}>
          {form.name || '未命名用例'}
        </h3>
        <div className="case-detail__actions">
          <Button size="sm" variant="bordered" colors="neutral" disabled={saving} onClick={() => void emitCopy()}>
            复制
          </Button>
          <Button size="sm" variant="bordered" colors="danger" disabled={saving} onClick={() => emitDelete()}>
            删除
          </Button>
          <Button size="sm" colors="primary" loading={saving} onClick={() => void saveAll()}>
            保存
          </Button>
        </div>
      </header>

      <StudioSubTabs
        className="case-detail__main-tabs"
        tabClassName="case-main-tab"
        items={MAIN_TABS.map((t) => ({ key: t.key, label: t.label }))}
        active={mainTab}
        onChange={(key) => setMainTab(key as (typeof MAIN_TABS)[number]['key'])}
      />

      <div className="case-detail__scroll">
        {mainTab === 'detail' ? (
          <>
            <section className="case-block">
              <h4 className="case-block__title">用例详情</h4>
              <div className="case-meta-form">
                <FormField name="名称" required>
                  <Input value={form.name} maxLength={255} onChange={(e) => patchForm('name', e.target.value)} />
                </FormField>
                <FormField name="目录">
                  <Select
                    className="w-full"
                    value={String(form.folder_id)}
                    onValueChange={(v) => patchForm('folder_id', Number(v))}
                    items={folderItems}
                  />
                </FormField>
                <FormField name="优先级">
                  <Select
                    className="w-full"
                    value={form.priority}
                    onValueChange={(v) => patchForm('priority', v)}
                    items={[
                      { id: 'P0', label: 'P0', value: 'P0' },
                      { id: 'P1', label: 'P1', value: 'P1' },
                      { id: 'P2', label: 'P2', value: 'P2' },
                    ]}
                  />
                </FormField>
                <FormField name="执行状态">
                  <Select
                    className="w-full"
                    value={draft.execResult}
                    onValueChange={(v) => patchDraft({ execResult: v as CaseExecResult })}
                    items={[
                      { id: 'passed', label: '通过', value: 'passed' },
                      { id: 'failed', label: '失败', value: 'failed' },
                      { id: 'pending', label: '待测', value: 'pending' },
                    ]}
                  />
                </FormField>
                <FormField name="用例状态">
                  <Select
                    className="w-full"
                    value={form.status}
                    onValueChange={(v) => patchForm('status', v)}
                    items={CASE_STATUS_OPTIONS.map((o) => ({ id: o.id, label: o.label, value: o.value }))}
                  />
                </FormField>
                <FormField name="标签">
                  <Input
                    value={form.tags.join(',')}
                    placeholder="多个标签用逗号分隔"
                    onChange={(e) =>
                      patchForm(
                        'tags',
                        e.target.value
                          .split(',')
                          .map((t) => t.trim())
                          .filter(Boolean),
                      )
                    }
                  />
                </FormField>
                <FormField name="创建人">
                  <Input value={creatorLabel} disabled />
                </FormField>
                <FormField name="更新时间">
                  <Input value={updatedLabel} disabled />
                </FormField>
                <FormField name="用例描述" className="case-meta-form__full">
                  <Textarea
                    rows={3}
                    value={form.description}
                    placeholder="请输入用例描述"
                    onChange={(e) => patchForm('description', e.target.value)}
                  />
                </FormField>
              </div>
            </section>

            <section className="case-block case-block--req">
              <h4 className="case-block__title">请求信息</h4>
              <div className="case-url-bar">
                <MethodSelect value={form.method} onValueChange={(v) => patchForm('method', v)} />
                <Input
                  className="case-url-bar__input"
                  value={form.api_path}
                  placeholder="{{baseUrl}}/path"
                  onChange={(e) => patchForm('api_path', e.target.value)}
                />
                <Button
                  size="sm"
                  colors="primary"
                  loading={sending || loadingDetail}
                  onClick={() => void onSend()}
                >
                  发送
                </Button>
              </div>
              {lastResponse ? (
                <CodeEditor
                  readOnly
                  value={lastResponse}
                  language={guessCodeLanguage(lastResponse, 'plaintext')}
                  minHeight={240}
                />
              ) : null}
              <div className="case-sub-tabs case-sub-tabs--scroll">
                {REQUEST_SUB_TABS.map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    className={`case-sub-tab${draft.requestSubTab === st.key ? ' active' : ''}`}
                    onClick={() => patchDraft({ requestSubTab: st.key })}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {draft.requestSubTab === 'body' ? (
                <>
                  <div className="body-type-row">
                    <div className="body-mode-radio-wrap">
                      <SegmentedRadio
                        value={draft.bodyType}
                        options={BODY_TYPES}
                        onChange={(v) => patchDraft({ bodyType: v })}
                      />
                      {draft.bodyType === 'raw' ? (
                        <Select
                          size="sm"
                          className="body-mode-radio__raw-select"
                          value={draft.rawContentType}
                          onValueChange={(v) => patchDraft({ rawContentType: v })}
                          items={RAW_CONTENT_TYPE_OPTIONS.map((o) => ({
                            id: o.value,
                            label: o.label,
                            value: o.value,
                          }))}
                        />
                      ) : null}
                    </div>
                  </div>
                  {draft.bodyType === 'raw' ? (
                    <CodeEditor
                      value={draft.rawBody}
                      language={guessCodeLanguage(draft.rawBody, 'json')}
                      minHeight={240}
                      onChange={(v) => patchDraft({ rawBody: v })}
                    />
                  ) : draft.bodyType === 'none' ? (
                    <div className="case-panel-hint">该请求没有 Body</div>
                  ) : (
                    <KvRowsEditor
                      value={paramRowsToKvJson(draft.bodyParams)}
                      onChange={(v) => patchDraft({ bodyParams: kvJsonToParamRows(v, draft.bodyParams) })}
                      showType
                      typeOptions={BODY_FORM_TYPE_OPTIONS}
                    />
                  )}
                </>
              ) : draft.requestSubTab === 'params' ? (
                <KvRowsEditor
                  value={paramRowsToKvJson(draft.queryParams)}
                  onChange={(v) => patchDraft({ queryParams: kvJsonToParamRows(v, draft.queryParams) })}
                  showType
                  typeOptions={PARAM_TYPE_OPTIONS}
                />
              ) : draft.requestSubTab === 'headers' ? (
                <KvRowsEditor
                  value={paramRowsToKvJson(draft.headerRows)}
                  onChange={(v) => patchDraft({ headerRows: kvJsonToParamRows(v, draft.headerRows) })}
                />
              ) : draft.requestSubTab === 'cookies' ? (
                <KvRowsEditor
                  value={paramRowsToKvJson(draft.cookieRows)}
                  onChange={(v) => patchDraft({ cookieRows: kvJsonToParamRows(v, draft.cookieRows) })}
                />
              ) : draft.requestSubTab === 'auth' ? (
                <div className="api-workbench__form">
                  <FormField name="认证方式">
                    <Select
                      className="w-full"
                      value={draft.authType}
                      onValueChange={(v) => patchDraft({ authType: v as ApiCaseDraft['authType'] })}
                      items={[
                        { id: 'none', label: '无认证', value: 'none' },
                        { id: 'bearer', label: 'Bearer Token', value: 'bearer' },
                        { id: 'basic', label: 'Basic Auth', value: 'basic' },
                      ]}
                    />
                  </FormField>
                  {draft.authType === 'bearer' ? (
                    <FormField name="Token">
                      <Textarea rows={3} value={draft.authBearer} onChange={(e) => patchDraft({ authBearer: e.target.value })} />
                    </FormField>
                  ) : null}
                  {draft.authType === 'basic' ? (
                    <>
                      <FormField name="用户名">
                        <Input value={draft.authBasicUser} onChange={(e) => patchDraft({ authBasicUser: e.target.value })} />
                      </FormField>
                      <FormField name="密码">
                        <Input type="password" value={draft.authBasicPass} onChange={(e) => patchDraft({ authBasicPass: e.target.value })} />
                      </FormField>
                    </>
                  ) : null}
                </div>
              ) : draft.requestSubTab === 'pre' ? (
                <CodeEditor
                  value={draft.preScript}
                  language="javascript"
                  minHeight={280}
                  onChange={(v) => patchDraft({ preScript: v })}
                />
              ) : draft.requestSubTab === 'post' ? (
                <CodeEditor
                  value={draft.postScript}
                  language="javascript"
                  minHeight={280}
                  onChange={(v) => patchDraft({ postScript: v })}
                />
              ) : draft.requestSubTab === 'settings' ? (
                <div className="other-settings">
                  <div className="other-settings__item">
                    <span className="other-settings__label">执行模式</span>
                    <Select
                      className="other-settings__ctrl"
                      value={draft.execMode}
                      onValueChange={(v) => patchDraft({ execMode: v as ApiCaseDraft['execMode'] })}
                      items={[
                        { id: 'http', label: 'HTTP 步骤', value: 'http' },
                        { id: 'keyword', label: 'Keyword 关键字', value: 'keyword' },
                        { id: 'python', label: 'Python 脚本', value: 'python' },
                      ]}
                    />
                  </div>
                  <div className="other-settings__item">
                    <span className="other-settings__label">超时时间</span>
                    <Input
                      type="number"
                      className="w-[120px]"
                      value={String(draft.timeoutMs)}
                      onChange={(e) => patchDraft({ timeoutMs: Number(e.target.value) || 0 })}
                    />
                    <span className="other-settings__unit">ms</span>
                  </div>
                  <div className="other-settings__item">
                    <span className="other-settings__label">重试次数</span>
                    <Input
                      type="number"
                      className="w-[80px]"
                      value={String(draft.retryCount)}
                      onChange={(e) => patchDraft({ retryCount: Number(e.target.value) || 0 })}
                    />
                  </div>
                </div>
              ) : draft.requestSubTab === 'keyword' ? (
                <>
                  <p className="tab-hint">支持：log / sleep / set / http / assert_status / assert_contains（每行一条）</p>
                  <CodeEditor
                    value={draft.keywordScript}
                    language="plaintext"
                    minHeight={320}
                    onChange={(v) => patchDraft({ keywordScript: v, execMode: 'keyword' })}
                  />
                </>
              ) : draft.requestSubTab === 'python' ? (
                <>
                  <p className="tab-hint">Python 脚本可读写 ctx，需设置 ctx[&quot;passed&quot;] = True/False</p>
                  <CodeEditor
                    value={draft.pythonScript}
                    language="python"
                    minHeight={320}
                    onChange={(v) => patchDraft({ pythonScript: v, execMode: 'python' })}
                  />
                </>
              ) : (
                <div className="case-panel-hint">功能开发中</div>
              )}
            </section>

            <section className="case-block case-block--expect">
              <h4 className="case-block__title">预期结果</h4>
              <div className="case-sub-tabs">
                {EXPECT_SUB_TABS.map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    className={`case-sub-tab${draft.expectSubTab === st.key ? ' active' : ''}`}
                    onClick={() => patchDraft({ expectSubTab: st.key })}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              {draft.expectSubTab === 'body' ? (
                <>
                  <div className="case-sub-tabs case-sub-tabs--assert">
                    {ASSERT_TYPES.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        className={`case-sub-tab${draft.assertType === item.value ? ' active' : ''}`}
                        onClick={() => patchDraft({ assertType: item.value })}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  {(() => {
                    const meta = ASSERT_BODY_FORM[draft.assertType]
                    const assertLanguage: CodeEditorLanguage =
                      draft.assertType === 'script'
                        ? 'python'
                        : draft.assertType === 'json' || draft.assertType === 'json_schema'
                          ? 'json'
                          : 'plaintext'
                    const editor = (
                      <div className="case-assert-editor">
                        {meta.hint ? <p className="tab-hint">{meta.hint}</p> : null}
                        <CodeEditor
                          value={draft.expectedBody}
                          language={assertLanguage}
                          minHeight={meta.rows >= 12 ? 280 : 200}
                          onChange={(v) => patchDraft({ expectedBody: v })}
                        />
                      </div>
                    )
                    if (meta.showExtract) {
                      return (
                        <div className="case-extract-grid">
                          {editor}
                          {renderExtractPanel(draft, patchDraft)}
                        </div>
                      )
                    }
                    return editor
                  })()}
                </>
              ) : draft.expectSubTab === 'headers' ? (
                <KvRowsEditor
                  value={paramRowsToKvJson(draft.expectedHeaderRows)}
                  onChange={(v) => patchDraft({ expectedHeaderRows: kvJsonToParamRows(v, draft.expectedHeaderRows) })}
                />
              ) : (
                <FormField name="期望状态码">
                  <Input
                    type="number"
                    className="w-[120px]"
                    value={String(draft.expectedStatusCode)}
                    onChange={(e) => patchDraft({ expectedStatusCode: Number(e.target.value) || 200 })}
                  />
                </FormField>
              )}
            </section>

            <section className="case-block case-block--settings">
              <h4 className="case-block__title">其他设置</h4>
              <div className="other-settings">
                <div className="other-settings__item">
                  <span className="other-settings__label">执行环境</span>
                  <Select
                    className="other-settings__ctrl"
                    value={draft.envId != null ? String(draft.envId) : 'none'}
                    onValueChange={(v) => patchDraft({ envId: v === 'none' ? null : Number(v) })}
                    items={[
                      { id: 'none', label: '选择环境', value: 'none' },
                      ...environments.map((e) => ({
                        id: String(e.id),
                        label: e.name,
                        value: String(e.id),
                      })),
                    ]}
                  />
                </div>
                <div className="other-settings__item">
                  <span className="other-settings__label">超时时间</span>
                  <Input
                    type="number"
                    className="w-[120px]"
                    value={String(draft.timeoutMs)}
                    onChange={(e) => patchDraft({ timeoutMs: Number(e.target.value) || 0 })}
                  />
                  <span className="other-settings__unit">ms</span>
                </div>
                <div className="other-settings__item">
                  <span className="other-settings__label">重试次数</span>
                  <Input
                    type="number"
                    className="w-[80px]"
                    value={String(draft.retryCount)}
                    onChange={(e) => patchDraft({ retryCount: Number(e.target.value) || 0 })}
                  />
                </div>
              </div>
            </section>
          </>
        ) : mainTab === 'steps' ? (
          <section className="case-block">
            <div className="api-col-apis-toolbar">
              <h4 className="case-block__title">测试步骤（业务流）</h4>
              <Button size="sm" colors="primary" onClick={() => patchDraft({ steps: [...draft.steps, emptyStepRow()] })}>
                + 添加步骤
              </Button>
            </div>
            {draft.steps.length ? (
              draft.steps.map((step, index) => (
                <div key={step.id} className="case-step-row">
                  <Input
                    size="sm"
                    value={step.name}
                    placeholder="步骤名"
                    onChange={(e) => {
                      const steps = [...draft.steps]
                      steps[index] = { ...steps[index], name: e.target.value }
                      patchDraft({ steps })
                    }}
                  />
                  <Select
                    value={step.request_id != null ? String(step.request_id) : 'none'}
                    onValueChange={(v) => {
                      const steps = [...draft.steps]
                      steps[index] = { ...steps[index], request_id: v !== 'none' ? Number(v) : null }
                      patchDraft({ steps })
                    }}
                    items={[
                      { id: 'none', label: '未关联接口', value: 'none' },
                      ...requests.map((r) => ({
                        id: String(r.id),
                        label: `${r.method || 'GET'} ${r.name || `#${r.id}`}`,
                        value: String(r.id),
                      })),
                    ]}
                  />
                  <Input
                    type="number"
                    size="sm"
                    value={String(step.sleep_ms)}
                    placeholder="延迟ms"
                    onChange={(e) => {
                      const steps = [...draft.steps]
                      steps[index] = { ...steps[index], sleep_ms: Number(e.target.value) || 0 }
                      patchDraft({ steps })
                    }}
                  />
                  <Button
                    size="sm"
                    variant="light"
                    colors="danger"
                    onClick={() => patchDraft({ steps: draft.steps.filter((_, i) => i !== index) })}
                  >
                    删除
                  </Button>
                </div>
              ))
            ) : (
              <StudioEmptyTip>未配置步骤时将按用例自身请求信息执行</StudioEmptyTip>
            )}
          </section>
        ) : mainTab === 'apis' ? (
          <section className="case-block">
            <div className="api-col-apis-toolbar">
              <h4 className="case-block__title">关联接口</h4>
              <Select
                value={addLinkedRequestId}
                onValueChange={(v) => {
                  if (!v || v === 'none') return
                  const id = Number(v)
                  if (!draft.linked_request_ids.includes(id)) {
                    patchDraft({ linked_request_ids: [...draft.linked_request_ids, id] })
                  }
                  if (!httpRequestId) setHttpRequestId(id)
                  setAddLinkedRequestId('none')
                }}
                items={[
                  { id: 'none', label: '添加关联接口', value: 'none' },
                  ...requests
                    .filter((r) => !draft.linked_request_ids.includes(r.id))
                    .map((r) => ({
                      id: String(r.id),
                      label: `${r.method || 'GET'} ${r.name || `#${r.id}`}`,
                      value: String(r.id),
                    })),
                ]}
              />
            </div>
            <div className="api-workbench-table-host">
              <AppTable
                rowKey="id"
                pagination={false}
                dataSource={draft.linked_request_ids
                  .map((id) => {
                    const r = requests.find((x) => x.id === id)
                    return r
                      ? { id, name: r.name || `接口 #${id}`, method: r.method || 'GET', path: r.path || '/' }
                      : { id, name: `接口 #${id}`, method: '—', path: '—' }
                  })}
                columns={[
                  {
                    title: '主接口',
                    width: 72,
                    render: (_: unknown, row: { id: number }) => (
                      <button
                        type="button"
                        className={`case-primary-pick${httpRequestId === row.id ? ' is-active' : ''}`}
                        onClick={() => setHttpRequestId(row.id)}
                      >
                        {httpRequestId === row.id ? '●' : '○'}
                      </button>
                    ),
                  },
                  { title: '名称', dataIndex: 'name', ellipsis: true },
                  {
                    title: '方法',
                    dataIndex: 'method',
                    width: 80,
                    render: (v: string) => <MethodChip method={v || 'GET'} />,
                  },
                  { title: '路径', dataIndex: 'path', ellipsis: true },
                  {
                    title: '操作',
                    key: 'operation',
                    width: 56,
                    align: 'center',
                    ellipsis: false,
                    columnSetting: false,
                    render: (_: unknown, row: { id: number }) => (
                      <TableActionIcon
                        icon={<IconTrash size={16} />}
                        label="删除"
                        colors="danger"
                        onClick={() => {
                          const next = draft.linked_request_ids.filter((x) => x !== row.id)
                          patchDraft({ linked_request_ids: next })
                          if (httpRequestId === row.id) setHttpRequestId(next[0] ?? null)
                        }}
                      />
                    ),
                  },
                ]}
              />
            </div>
          </section>
        ) : mainTab === 'scenes' ? (
          <section className="case-block">
            <div className="api-col-apis-toolbar">
              <h4 className="case-block__title">关联场景（接口集合）</h4>
              <Select
                value={addSceneId}
                onValueChange={(v) => {
                  if (!v || v === 'none') return
                  const id = Number(v)
                  if (!draft.linked_collection_ids.includes(id)) {
                    patchDraft({ linked_collection_ids: [...draft.linked_collection_ids, id] })
                  }
                  setAddSceneId('none')
                }}
                items={[
                  { id: 'none', label: '添加关联场景', value: 'none' },
                  ...collections
                    .filter((c) => !draft.linked_collection_ids.includes(c.id))
                    .map((c) => ({
                      id: String(c.id),
                      label: c.name || `集合 ${c.id}`,
                      value: String(c.id),
                    })),
                ]}
              />
            </div>
            <div className="api-workbench-table-host">
              <AppTable
                rowKey="id"
                pagination={false}
                dataSource={draft.linked_collection_ids
                  .map((id) => collections.find((c) => c.id === id))
                  .filter((c): c is CollectionRow => c != null)}
                columns={[
                  { title: '场景名称', dataIndex: 'name', ellipsis: true },
                  {
                    title: '操作',
                    key: 'operation',
                    width: 56,
                    align: 'center',
                    ellipsis: false,
                    columnSetting: false,
                    render: (_: unknown, row: CollectionRow) => (
                      <TableActionIcon
                        icon={<IconTrash size={16} />}
                        label="删除"
                        colors="danger"
                        onClick={() =>
                          patchDraft({
                            linked_collection_ids: draft.linked_collection_ids.filter((x) => x !== row.id),
                          })
                        }
                      />
                    ),
                  },
                ]}
              />
            </div>
          </section>
        ) : (
          <section className="case-block">
            <h4 className="case-block__title">执行历史</h4>
            {historyLoading ? (
              <p className="tab-hint">加载执行记录…</p>
            ) : historyLogs.length ? (
              <div className="case-history-list">
                {historyLogs.map((log) => (
                  <div key={log.id} className="case-history-item">
                    <div className="case-history-item__meta">
                      {log.created_time || '—'} · {log.run_status || '—'}
                      {log.duration_ms != null ? ` · ${log.duration_ms}ms` : ''}
                    </div>
                    {log.error_message ? <p className="tab-hint">{log.error_message}</p> : null}
                    <JsonCodeEditor
                      readOnly
                      value={JSON.stringify(log.response_snapshot ?? {}, null, 2)}
                      minHeight={200}
                      className="app-code-editor--fill"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <StudioEmptyTip>暂无执行记录</StudioEmptyTip>
            )}
          </section>
        )}
      </div>

      <Dialog
        open={runResultOpen}
        onOpenChange={setRunResultOpen}
        title={runSummary?.case_name ? `用例执行：${runSummary.case_name}` : '用例执行结果'}
        size="md"
        footer={
          <div className="flex justify-end px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                关闭
              </Button>
            </DialogClose>
          </div>
        }
      >
        {runSummary ? (
          <div className="api-workbench__form">
            <p>
              结果：
              <Tag size="sm" bordered colors={runSummary.passed ? 'secondary' : 'danger'}>
                {runSummary.passed ? '通过' : '失败'}
              </Tag>
              {runSummary.duration_ms != null ? ` · ${runSummary.duration_ms}ms` : ''}
            </p>
            {runSummary.steps?.length ? (
              <div className="api-workbench-table-host">
                <AppTable
                  rowKey="step_index"
                  pagination={false}
                  dataSource={runSummary.steps}
                  columns={[
                    {
                      title: '#',
                      width: 48,
                      render: (_: unknown, row) => (row.step_index ?? 0) + 1,
                    },
                    {
                      title: '步骤',
                      dataIndex: 'step_name',
                      ellipsis: true,
                      render: (v: string | undefined, row) =>
                        v || (row.request_id ? `接口 #${row.request_id}` : '—'),
                    },
                    {
                      title: 'HTTP',
                      width: 72,
                      render: (_: unknown, row) => row.result?.status_code ?? '—',
                    },
                    {
                      title: '耗时(ms)',
                      width: 88,
                      render: (_: unknown, row) => row.result?.duration_ms ?? '—',
                    },
                    {
                      title: '结果',
                      width: 88,
                      render: (_: unknown, row) => {
                        const passed = row.result?.passed
                        if (passed == null) return '—'
                        return passed ? '通过' : '失败'
                      },
                    },
                  ]}
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </Dialog>
    </div>
  )
}
