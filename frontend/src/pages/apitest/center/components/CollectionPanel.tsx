import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoCollectionAPI, ApiAutoEnvironmentAPI, ApiAutoMockAPI, ApiAutoRequestAPI, ApiAutoRunLogAPI, ApiAutoTestCaseAPI } from '@/api/apitest'
import { Controller, useForm } from 'react-hook-form'
import { IconChevronDown, IconFolder, IconFolderOpen, IconTrash, IconX } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import Select from '@ntestercui/Select'
import { Checkbox } from '@ntestercui/Checkbox'
import Switch from '@ntestercui/Switch'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Popover } from '@ntestercui/Popover'
import Tag from '@ntestercui/Tag'
import FormField from '@/components/business/FormField'
import MultiSelect from '@/components/business/MultiSelect'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { TableActionIcon } from '@/components/business/TableActions'
import {
  COLLECTION_STATUS_OPTIONS,
  caseStatusLabel,
  caseStatusTone,
  collectionStatusLabel,
  collectionStatusTone,
} from '../../constants'
import { runStatusTone, unwrapArray } from '../../utils'
import {
  defaultColDraft,
  defaultMockBasePath,
  syncMockRulesFromSteps,
  type ApiColDraft,
} from '../../utils/useApiColDraft'
import { AsideSearch, MethodChip, StudioSubTabs } from './studio'

interface ColRunLogRow {
  id: number
  run_status?: string
  duration_ms?: number
  created_time?: string
  error_message?: string
}

interface TestCaseRow {
  id: number
  name?: string
  code?: string
  case_code?: string
  method?: string
  api_path?: string
  priority?: string
  case_status?: string
  tags?: string[]
  request_id?: number | null
  http_request_id?: number | null
}

interface EnvRow {
  id: number
  name?: string
}

interface CollectionStep {
  request_id: number
  sleep_ms?: number
  order?: number
}

interface CollectionRow {
  id: number
  name: string
  code?: string
  steps?: CollectionStep[]
  collection_status?: string
  description?: string | null
  case_links?: number[]
  mock_config?: Record<string, unknown>
}

interface RequestRow {
  id: number
  name?: string
  method?: string
  path?: string
  url_path?: string
}

interface CollectionForm {
  name: string
  code: string
  description: string
  collection_status: string
}

const DEFAULT_FORM: CollectionForm = {
  name: '',
  code: '',
  description: '',
  collection_status: 'draft',
}

const API_LIST_COLLAPSE_LIMIT = 8

function normalizeCollectionStatus(status?: string | null): string {
  const raw = String(status || 'draft').toLowerCase()
  if (raw === 'active' || raw === 'enabled') return 'published'
  return raw
}

function normalizeSteps(raw: unknown): CollectionStep[] {
  if (!Array.isArray(raw)) return []
  const steps: CollectionStep[] = []
  raw.forEach((item, index) => {
    const row = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    const requestId = Number(row.request_id)
    if (!Number.isFinite(requestId) || requestId <= 0) return
    steps.push({
      request_id: requestId,
      sleep_ms: Number(row.sleep_ms) || 0,
      order: Number(row.order) || index + 1,
    })
  })
  return steps
}

export function CollectionPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [rows, setRows] = useState<CollectionRow[]>([])
  const [requests, setRequests] = useState<RequestRow[]>([])
  const [environments, setEnvironments] = useState<EnvRow[]>([])
  const [testCases, setTestCases] = useState<TestCaseRow[]>([])
  const [colDraft, setColDraft] = useState<ApiColDraft>(defaultColDraft())
  const [colRunLogs, setColRunLogs] = useState<ColRunLogRow[]>([])
  const [colLogsLoading, setColLogsLoading] = useState(false)
  const [mockPreviewUrl, setMockPreviewUrl] = useState('')
  const [mockSyncing, setMockSyncing] = useState(false)
  const [logDetailOpen, setLogDetailOpen] = useState(false)
  const [logDetail, setLogDetail] = useState<unknown>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [runningId, setRunningId] = useState<number | null>(null)
  const [treeSearch, setTreeSearch] = useState('')
  const [listSearch, setListSearch] = useState('')
  const [apiSearch, setApiSearch] = useState('')
  const [caseSearch, setCaseSearch] = useState('')
  const [apisExpanded, setApisExpanded] = useState(false)
  const [casesExpanded, setCasesExpanded] = useState(false)
  const [selectedStepIds, setSelectedStepIds] = useState<number[]>([])
  const [selectedCaseIds, setSelectedCaseIds] = useState<number[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [steps, setSteps] = useState<CollectionStep[]>([])
  const [detailTab, setDetailTab] = useState('detail')
  const [subTab, setSubTab] = useState('apis')
  const [open, setOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [addCaseOpen, setAddCaseOpen] = useState(false)
  const [delayOpen, setDelayOpen] = useState(false)
  const [delayMs, setDelayMs] = useState('0')
  const [pickIds, setPickIds] = useState<number[]>([])
  const [pickCaseIds, setPickCaseIds] = useState<number[]>([])
  const [submitting, setSubmitting] = useState(false)
  const createForm = useForm<CollectionForm>({ defaultValues: DEFAULT_FORM })
  const detailForm = useForm<CollectionForm>({ defaultValues: DEFAULT_FORM })

  const selectedRow = useMemo(
    () => rows.find((r) => r.id === selectedId) ?? null,
    [rows, selectedId],
  )

  const openDetail = useCallback((id: number) => {
    setSelectedId(id)
    setDetailOpen(true)
  }, [])

  const closeDetail = useCallback(() => {
    setDetailOpen(false)
  }, [])

  const requestMap = useMemo(() => {
    const map = new Map<number, RequestRow>()
    for (const r of requests) map.set(r.id, r)
    return map
  }, [requests])

  const filteredRows = useMemo(() => {
    const q = listSearch.trim().toLowerCase() || treeSearch.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((r) => {
      const hay = `${r.name} ${r.code || ''} ${r.description || ''}`.toLowerCase()
      return hay.includes(q)
    })
  }, [listSearch, rows, treeSearch])

  const resolvedSteps = useMemo(() => {
    return steps.map((s, index) => {
      const req = requestMap.get(s.request_id)
      return {
        key: `${s.request_id}-${index}`,
        request_id: s.request_id,
        name: req?.name || `接口 #${s.request_id}`,
        method: req?.method || 'GET',
        url_path: req?.path || req?.url_path || '—',
        sleep_ms: s.sleep_ms ?? 0,
      }
    })
  }, [requestMap, steps])

  const displayedSteps = useMemo(() => {
    const q = apiSearch.trim().toLowerCase()
    const list = q
      ? resolvedSteps.filter((s) => {
          const hay = `${s.name} ${s.method} ${s.url_path}`.toLowerCase()
          return hay.includes(q)
        })
      : resolvedSteps
    if (apisExpanded || list.length <= API_LIST_COLLAPSE_LIMIT) return list
    return list.slice(0, API_LIST_COLLAPSE_LIMIT)
  }, [apiSearch, apisExpanded, resolvedSteps])

  const stepRequestIds = useMemo(() => new Set(steps.map((s) => s.request_id)), [steps])

  const linkedCases = useMemo(
    () => testCases.filter((tc) => colDraft.linkedCaseIds.includes(tc.id)),
    [colDraft.linkedCaseIds, testCases],
  )

  const filteredCases = useMemo(() => {
    const q = caseSearch.trim().toLowerCase()
    if (!q) return linkedCases
    return linkedCases.filter((c) => {
      const code = c.case_code || c.code || ''
      const hay = `${c.name || ''} ${code} ${c.api_path || ''} ${(c.tags || []).join(' ')}`.toLowerCase()
      return hay.includes(q)
    })
  }, [caseSearch, linkedCases])

  const displayedCases = useMemo(() => {
    if (casesExpanded || filteredCases.length <= API_LIST_COLLAPSE_LIMIT) return filteredCases
    return filteredCases.slice(0, API_LIST_COLLAPSE_LIMIT)
  }, [casesExpanded, filteredCases])

  const addableCases = useMemo(() => {
    const linked = new Set(colDraft.linkedCaseIds)
    const reqIds = stepRequestIds
    return testCases
      .filter((c) => !linked.has(c.id))
      .sort((a, b) => {
        const aid = a.http_request_id ?? a.request_id
        const bid = b.http_request_id ?? b.request_id
        const am = aid != null && reqIds.has(Number(aid)) ? 0 : 1
        const bm = bid != null && reqIds.has(Number(bid)) ? 0 : 1
        if (am !== bm) return am - bm
        return String(a.name || '').localeCompare(String(b.name || ''), 'zh-CN')
      })
  }, [colDraft.linkedCaseIds, stepRequestIds, testCases])

  const availableRequests = useMemo(() => {
    const inSteps = new Set(steps.map((s) => s.request_id))
    return requests.filter((r) => !inSteps.has(r.id))
  }, [requests, steps])

  const requestMapForMock = useMemo(() => {
    const map = new Map<number, { name: string; method: string; url_path: string }>()
    for (const r of requests) {
      map.set(r.id, {
        name: r.name || `#${r.id}`,
        method: r.method || 'GET',
        url_path: r.path || r.url_path || '/',
      })
    }
    return map
  }, [requests])

  const loadColRunLogs = useCallback(
    async (collectionId: number) => {
      setColLogsLoading(true)
      try {
        const res = await ApiAutoRunLogAPI.listRunLog({ project_id: projectId, 
          run_type: 'collection',
          target_id: collectionId,
          limit: 50,
        })
        setColRunLogs(unwrapArray<ColRunLogRow>(res))
      } catch {
        setColRunLogs([])
      } finally {
        setColLogsLoading(false)
      }
    },
    [projectId],
  )

  const openColRunLogDetail = useCallback(async (id: number) => {
    try {
      setLogDetail(await ApiAutoRunLogAPI.detailRunLog(id))
      setLogDetailOpen(true)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载详情失败')
    }
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [list, reqList, envList, caseList] = await Promise.all([
        unwrapArray<CollectionRow>(await ApiAutoCollectionAPI.listCollection({ project_id: projectId })),
        unwrapArray<RequestRow>(await ApiAutoRequestAPI.listRequest({ project_id: projectId })),
        unwrapArray<EnvRow>(await ApiAutoEnvironmentAPI.listEnvironment({ project_id: projectId })),
        unwrapArray<TestCaseRow>(await ApiAutoTestCaseAPI.listTestCase({ project_id: projectId })),
      ])
      setRows(list)
      setRequests(reqList)
      setEnvironments(envList)
      setTestCases(caseList)
      setSelectedId((prev) => {
        const stillExists = prev != null && list.some((r) => r.id === prev)
        if (!stillExists) {
          setDetailOpen(false)
          return null
        }
        return prev
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载集合失败')
      setRows([])
      setRequests([])
      setSelectedId(null)
      setDetailOpen(false)
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void load()
  }, [load, reloadToken])

  useEffect(() => {
    if (!selectedRow) {
      detailForm.reset(DEFAULT_FORM)
      setSteps([])
      setColDraft(defaultColDraft())
      setColRunLogs([])
      setMockPreviewUrl('')
      setDetailTab('detail')
      setSubTab('apis')
      setApiSearch('')
      return
    }
    detailForm.reset({
      name: selectedRow.name || '',
      code: selectedRow.code || '',
      description: selectedRow.description || '',
      collection_status: normalizeCollectionStatus(selectedRow.collection_status),
    })
    const normalizedSteps = normalizeSteps(selectedRow.steps)
    setSteps(normalizedSteps)
    const uiMeta =
      selectedRow.mock_config && typeof selectedRow.mock_config === 'object'
        ? (selectedRow.mock_config as { ui_meta?: Partial<ApiColDraft> }).ui_meta
        : undefined
    const mockCfg =
      selectedRow.mock_config && typeof selectedRow.mock_config === 'object'
        ? (selectedRow.mock_config as Record<string, unknown>)
        : {}
    const nextDraft: ApiColDraft = {
      ...defaultColDraft(),
      linkedCaseIds: Array.isArray(selectedRow.case_links)
        ? selectedRow.case_links.map(Number).filter((n) => Number.isFinite(n))
        : [],
      linkedEnvIds: Array.isArray(uiMeta?.linkedEnvIds)
        ? uiMeta!.linkedEnvIds!.map(Number).filter((n) => Number.isFinite(n))
        : [],
      mockEnabled: Boolean(mockCfg.enabled),
      mockBasePath: String(mockCfg.base_path || defaultMockBasePath(selectedRow.id)),
      mockRules: [],
    }
    setColDraft(nextDraft)
    void loadColRunLogs(selectedRow.id)
    void ApiAutoMockAPI
      .previewMockUrl(projectId, selectedRow.id)
      .then((res) => {
        const preview =
          (res as { base_url?: string })?.base_url
          || (res as { data?: { base_url?: string } })?.data?.base_url
          || ''
        setMockPreviewUrl(preview)
      })
      .catch(() => setMockPreviewUrl(''))
    setDetailTab('detail')
    setSubTab('apis')
    setApiSearch('')
    setCaseSearch('')
    setApisExpanded(false)
    setCasesExpanded(false)
    setSelectedStepIds([])
    setSelectedCaseIds([])
  }, [selectedRow, detailForm, loadColRunLogs, projectId])

  useEffect(() => {
    if (!selectedRow) return
    setColDraft((d) => ({
      ...d,
      mockRules: syncMockRulesFromSteps(steps, requestMapForMock, d.mockRules),
    }))
  }, [requestMapForMock, selectedRow, steps])

  const openCreate = () => {
    createForm.reset({ ...DEFAULT_FORM, code: `COL-${Date.now()}` })
    setOpen(true)
  }

  const submitCreate = createForm.handleSubmit(async (values) => {
    if (!values.name.trim()) {
      toast.error('请输入集合名称')
      return
    }
    setSubmitting(true)
    try {
      await ApiAutoCollectionAPI.createCollection({
        project_id: projectId,
        name: values.name.trim(),
        code: values.code.trim() || undefined,
        description: values.description.trim() || undefined,
        collection_status: values.collection_status,
        steps: [],
      })
      toast.success('已创建')
      setOpen(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  })

  const submitDetail = detailForm.handleSubmit(async (values) => {
    if (selectedId == null) return
    if (!values.name.trim()) {
      toast.error('请输入集合名称')
      return
    }
    setSaving(true)
    try {
      await ApiAutoCollectionAPI.updateCollection(selectedId, {
        project_id: projectId,
        name: values.name.trim(),
        code: values.code.trim() || undefined,
        description: values.description.trim() || undefined,
        collection_status: values.collection_status,
        steps: steps.map((s, index) => ({
          request_id: s.request_id,
          sleep_ms: s.sleep_ms ?? 0,
          order: index + 1,
        })),
        case_links: colDraft.linkedCaseIds,
        mock_config: {
          enabled: colDraft.mockEnabled,
          tag: `col-${selectedId}`,
          base_path: colDraft.mockBasePath || defaultMockBasePath(selectedId),
          ui_meta: {
            linkedEnvIds: colDraft.linkedEnvIds,
          },
        },
      })
      if (colDraft.mockEnabled) {
        await ApiAutoMockAPI.syncMockRules(projectId, {
          collection_id: selectedId,
          mock_config: {
            enabled: colDraft.mockEnabled,
            tag: `col-${selectedId}`,
            base_path: colDraft.mockBasePath || defaultMockBasePath(selectedId),
          },
          rules: colDraft.mockRules.map((r, index) => ({
            rule_key: r.id,
            request_id: r.request_id,
            name: r.name,
            method: r.method,
            path_pattern: r.path,
            enabled: r.enabled,
            status_code: r.status_code,
            delay_ms: r.delay_ms,
            response_body: r.body,
            response_mode: r.response_mode || 'static',
            response_script: r.response_script || undefined,
            sort_order: index,
          })),
        })
      }
      toast.success('已保存')
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSaving(false)
    }
  })

  const handleRun = async (row: CollectionRow) => {
    setRunningId(row.id)
    try {
      await ApiAutoCollectionAPI.runCollection(row.id, {})
      toast.success('已触发执行')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '执行失败')
    } finally {
      setRunningId(null)
    }
  }

  const handleDelete = (row: CollectionRow) => {
    confirm({
      title: '删除集合',
      content: `确认删除「${row.name}」？`,
      onOk: async () => {
        try {
          await ApiAutoCollectionAPI.deleteCollection([row.id])
          toast.success('已删除')
          if (selectedId === row.id) {
            setSelectedId(null)
            setDetailOpen(false)
          }
          await load()
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '删除失败')
        }
      },
    })
  }

  const removeStep = (requestId: number) => {
    setSteps((prev) => prev.filter((s) => s.request_id !== requestId))
    setSelectedStepIds((prev) => prev.filter((id) => id !== requestId))
  }

  const unlinkCase = (caseId: number) => {
    setColDraft((d) => ({
      ...d,
      linkedCaseIds: d.linkedCaseIds.filter((id) => id !== caseId),
    }))
    setSelectedCaseIds((prev) => prev.filter((id) => id !== caseId))
  }

  const syncCasesFromSteps = () => {
    if (!stepRequestIds.size) {
      toast.warning('请先在接口列表中添加接口')
      return
    }
    const linked = new Set(colDraft.linkedCaseIds)
    let added = 0
    for (const c of testCases) {
      const rid = c.http_request_id ?? c.request_id
      if (rid != null && stepRequestIds.has(Number(rid)) && !linked.has(c.id)) {
        linked.add(c.id)
        added += 1
      }
    }
    setColDraft((d) => ({ ...d, linkedCaseIds: [...linked] }))
    if (added) toast.success(`已匹配关联 ${added} 个用例`)
    else toast.info('没有可新增的匹配用例')
  }

  const confirmAddCases = () => {
    if (!pickCaseIds.length) return
    setColDraft((d) => ({
      ...d,
      linkedCaseIds: [...new Set([...d.linkedCaseIds, ...pickCaseIds])],
    }))
    setPickCaseIds([])
    setAddCaseOpen(false)
    toast.success('已关联用例')
  }

  const batchRemoveSteps = () => {
    if (!selectedStepIds.length) return
    confirm({
      title: '批量删除',
      content: `确定从集合中移除 ${selectedStepIds.length} 个接口？`,
      okType: 'danger',
      onOk: () => {
        const drop = new Set(selectedStepIds)
        setSteps((prev) => prev.filter((s) => !drop.has(s.request_id)))
        setColDraft((d) => ({
          ...d,
          mockRules: d.mockRules.filter((r) => !drop.has(r.request_id)),
        }))
        setSelectedStepIds([])
        toast.success('已移除')
      },
    })
  }

  const openBatchDelayDialog = () => {
    if (!selectedStepIds.length) return
    setDelayMs('0')
    setDelayOpen(true)
  }

  const confirmBatchDelay = () => {
    if (!/^\d+$/.test(delayMs.trim())) {
      toast.warning('请输入非负整数')
      return
    }
    const ms = Math.max(0, Number(delayMs) || 0)
    const ids = new Set(selectedStepIds)
    setSteps((prev) =>
      prev.map((s) => (ids.has(s.request_id) ? { ...s, sleep_ms: ms } : s)),
    )
    setDelayOpen(false)
    toast.success('已更新间隔')
  }

  const batchUnlinkCases = () => {
    if (!selectedCaseIds.length) return
    confirm({
      title: '取消关联',
      content: `确定取消关联 ${selectedCaseIds.length} 个用例？`,
      okType: 'danger',
      onOk: () => {
        const drop = new Set(selectedCaseIds)
        setColDraft((d) => ({
          ...d,
          linkedCaseIds: d.linkedCaseIds.filter((id) => !drop.has(id)),
        }))
        setSelectedCaseIds([])
        toast.success('已取消关联')
      },
    })
  }

  const updateSleep = (requestId: number, sleepMs: number) => {
    setSteps((prev) =>
      prev.map((s) =>
        s.request_id === requestId ? { ...s, sleep_ms: Math.max(0, sleepMs) } : s,
      ),
    )
  }

  const confirmAddSteps = () => {
    if (!pickIds.length) {
      toast.error('请选择要添加的接口')
      return
    }
    setSteps((prev) => {
      const next = [...prev]
      for (const rid of pickIds) {
        if (!next.some((s) => s.request_id === rid)) {
          next.push({ request_id: rid, sleep_ms: 0, order: next.length + 1 })
        }
      }
      return next
    })
    setPickIds([])
    setAddOpen(false)
    toast.success('已添加')
  }

  const togglePick = (id: number, checked: boolean) => {
    setPickIds((prev) => (checked ? [...prev, id] : prev.filter((x) => x !== id)))
  }

  const columns = useMemo<DataColumn<CollectionRow>[]>(
    () => [
      {
        title: '集合名称',
        dataIndex: 'name',
        ellipsis: true,
        render: (v: string, row: CollectionRow) => (
          <button
            type="button"
            className={`api-col-name-cell${selectedId === row.id ? ' is-active' : ''}`}
            onClick={() => openDetail(row.id)}
          >
            {v}
          </button>
        ),
      },
      { title: '编码', dataIndex: 'code', width: 120 },
      {
        title: '接口',
        width: 56,
        align: 'center',
        render: (_: unknown, row: CollectionRow) => row.steps?.length ?? 0,
      },
      {
        title: '用例',
        width: 56,
        align: 'center',
        render: (_: unknown, row: CollectionRow) =>
          Array.isArray(row.case_links) ? row.case_links.length : 0,
      },
      {
        title: '状态',
        dataIndex: 'collection_status',
        width: 88,
        render: (v: string) => (
          <Tag size="sm" bordered colors={collectionStatusTone(v)}>
            {collectionStatusLabel(v)}
          </Tag>
        ),
      },
      {
        ...buildOpColumn(140),
        render: (_: unknown, row: CollectionRow) =>
          buildRowActions(row, [
            {
              key: 'run',
              label: runningId === row.id ? '执行中' : '执行',
              onClick: () => void handleRun(row),
            },
            { key: 'delete', label: '删除', danger: true, onClick: () => handleDelete(row) },
          ]),
      },
    ],
    [openDetail, runningId, selectedId],
  )

  const stepColumns = useMemo<DataColumn<(typeof resolvedSteps)[number]>[]>(
    () => [
      { title: '接口名称', dataIndex: 'name', ellipsis: true },
      {
        title: '请求方式',
        dataIndex: 'method',
        width: 88,
        render: (v: string) => <MethodChip method={v || 'GET'} />,
      },
      { title: 'URL', dataIndex: 'url_path', ellipsis: true },
      {
        title: '间隔(ms)',
        width: 100,
        render: (_: unknown, row) => (
          <Input
            type="number"
            size="sm"
            value={String(row.sleep_ms)}
            onChange={(e) => updateSleep(row.request_id, Number(e.target.value) || 0)}
            className="w-[88px]"
          />
        ),
      },
      {
        title: '状态',
        width: 88,
        render: () => <span className="api-col-status-dot">已关联</span>,
      },
      {
        title: '操作',
        key: 'operation',
        width: 56,
        align: 'center',
        ellipsis: false,
        columnSetting: false,
        render: (_: unknown, row) => (
          <TableActionIcon
            icon={<IconTrash size={16} />}
            label="删除"
            colors="danger"
            onClick={() => removeStep(row.request_id)}
          />
        ),
      },
    ],
    [],
  )

  const caseColumns = useMemo<DataColumn<TestCaseRow>[]>(
    () => [
      { title: '用例名称', dataIndex: 'name', ellipsis: true },
      {
        title: '编号',
        width: 108,
        ellipsis: true,
        render: (_: unknown, row: TestCaseRow) => row.case_code || row.code || `TC-${row.id}`,
      },
      {
        title: '请求方式',
        dataIndex: 'method',
        width: 80,
        render: (v: string) => <MethodChip method={v || 'GET'} />,
      },
      { title: '接口路径', dataIndex: 'api_path', ellipsis: true },
      { title: '优先级', dataIndex: 'priority', width: 72 },
      {
        title: '状态',
        dataIndex: 'case_status',
        width: 80,
        render: (v: string) => (
          <Tag size="sm" bordered colors={caseStatusTone(v)}>
            {caseStatusLabel(v)}
          </Tag>
        ),
      },
      {
        title: '标签',
        width: 100,
        ellipsis: true,
        render: (_: unknown, row: TestCaseRow) =>
          (row.tags || []).slice(0, 2).join(', ') || '—',
      },
      {
        title: '操作',
        key: 'operation',
        width: 56,
        align: 'center',
        ellipsis: false,
        columnSetting: false,
        render: (_: unknown, row: TestCaseRow) => (
          <TableActionIcon
            icon={<IconTrash size={16} />}
            label="移除"
            colors="danger"
            onClick={() => unlinkCase(row.id)}
          />
        ),
      },
    ],
    [],
  )

  const status = detailForm.watch('collection_status')

  return (
    <div className="api-col-page">
      <div className={`api-col-workbench${detailOpen ? ' is-detail-open' : ''}`}>
        <aside className="studio-aside api-col-aside">
          <div className="api-col-aside__head">
            <span className="api-col-aside__title">集合列表</span>
            <Button size="sm" colors="primary" onClick={openCreate}>
              + 新建集合
            </Button>
          </div>
          <div className="aside-toolbar">
            <AsideSearch
              value={treeSearch}
              onChange={setTreeSearch}
              placeholder="搜索集合名称"
            />
          </div>
          <div className="api-col-tree-scroll">
            <ul className="studio-tree-list">
              <li>
                <div className="tree-node-row is-selected">
                  <button type="button" className="tree-node-row__main">
                    <span className="tree-node">
                      <IconFolder
                        size={14}
                        className="tree-node__ico tree-node__ico--folder"
                      />
                      <span className="tree-node__text">
                        全部集合
                        <span className="api-col-tree-node__cnt"> ({rows.length})</span>
                      </span>
                    </span>
                  </button>
                </div>
              </li>
            </ul>
          </div>
          <div className="api-col-aside__foot">
            <span className="api-col-bin">
              <IconTrash size={14} /> 回收站
            </span>
          </div>
        </aside>

        <main className="api-col-list-pane">
          <div className="api-col-list__head">
            <div>
              <h2 className="api-col-list__title">接口集合</h2>
              <p className="api-col-list__sub">共 {filteredRows.length} 个集合</p>
            </div>
            <Button
              size="sm"
              variant="bordered"
              colors="primary"
              loading={loading}
              onClick={() => void load()}
            >
              刷新
            </Button>
          </div>
          <div className="api-col-list__filters">
            <Input
              className="api-col-list__kw"
              placeholder="搜索集合"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
            />
          </div>
          <div className="api-col-table-wrap">
            <div className="api-workbench-table-host">
              <AppTable
                rowKey="id"
                className="api-col-art-table api-col-art-table--pick"
                loading={loading}
                columns={columns}
                dataSource={filteredRows}
                pagination={false}
                getRowClassName={(row) => (selectedId === row.id ? 'is-row-selected' : undefined)}
                onRowClick={(row) => openDetail(row.id)}
              />
            </div>
          </div>
        </main>

        {detailOpen && selectedRow ? (
          <section className="api-col-detail">
            <>
              <header className="api-col-detail__head">
                <button
                  type="button"
                  className="workbench-detail-close"
                  aria-label="关闭详情"
                  onClick={closeDetail}
                >
                  <IconX size={18} />
                </button>
                <div className="api-col-detail__tabs-top">
                  <button
                    type="button"
                    className={`api-col-tab${detailTab === 'detail' ? ' active' : ''}`}
                    onClick={() => setDetailTab('detail')}
                  >
                    集合详情
                  </button>
                  <button
                    type="button"
                    className={`api-col-tab${detailTab === 'log' ? ' active' : ''}`}
                    onClick={() => setDetailTab('log')}
                  >
                    操作日志
                  </button>
                </div>
                <div className="api-col-detail__actions">
                  <Button
                    size="sm"
                    variant="bordered"
                    colors="secondary"
                    loading={runningId === selectedRow.id}
                    onClick={() => void handleRun(selectedRow)}
                  >
                    运行
                  </Button>
                  <Button
                    size="sm"
                    variant="bordered"
                    colors="danger"
                    onClick={() => handleDelete(selectedRow)}
                  >
                    删除
                  </Button>
                  <Button
                    size="sm"
                    colors="primary"
                    loading={saving}
                    onClick={() => void submitDetail()}
                  >
                    保存
                  </Button>
                </div>
              </header>

              {detailTab === 'log' ? (
                <div className="api-col-detail__scroll">
                  {colLogsLoading ? (
                    <div className="tab-hint tab-hint--padded">加载执行记录…</div>
                  ) : (
                    <div className="api-workbench-table-host">
                      <AppTable
                        rowKey="id"
                        dataSource={colRunLogs}
                        pagination={false}
                        columns={[
                          { title: 'ID', dataIndex: 'id', width: 72 },
                          {
                            title: '结果',
                            dataIndex: 'run_status',
                            width: 88,
                            render: (v: string) => (
                              <Tag size="sm" bordered colors={runStatusTone(v)}>
                                {v || '—'}
                              </Tag>
                            ),
                          },
                          { title: '耗时(ms)', dataIndex: 'duration_ms', width: 96 },
                          { title: '时间', dataIndex: 'created_time', width: 168 },
                          { title: '错误', dataIndex: 'error_message', ellipsis: true },
                          {
                            ...buildOpColumn(120),
                            render: (_: unknown, row: ColRunLogRow) =>
                              buildRowActions(row, [
                                {
                                  key: 'detail',
                                  label: '详情',
                                  onClick: (r) => void openColRunLogDetail(r.id),
                                },
                              ]),
                          },
                        ]}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="api-col-detail__scroll">
                  <div className="api-col-meta-block">
                    <div className="api-col-meta-title">
                      <IconFolderOpen size={20} className="api-col-meta-ico" />
                      <Input
                        className="api-col-meta-name"
                        {...detailForm.register('name', { required: true })}
                      />
                      <Tag
                        size="sm"
                        bordered
                        colors={collectionStatusTone(status)}
                      >
                        {collectionStatusLabel(status)}
                      </Tag>
                    </div>
                    <form
                      className="api-workbench__form"
                      onSubmit={(e) => void submitDetail(e)}
                    >
                      <FormField name="编码">
                        <Input {...detailForm.register('code')} />
                      </FormField>
                      <FormField name="状态">
                        <Controller
                          control={detailForm.control}
                          name="collection_status"
                          render={({ field }) => (
                            <Select
                              value={field.value}
                              onValueChange={field.onChange}
                              items={COLLECTION_STATUS_OPTIONS.map((o) => ({
                                id: o.id,
                                label: o.label,
                                value: o.value,
                              }))}
                              className="w-full"
                            />
                          )}
                        />
                      </FormField>
                      <FormField name="集合描述">
                        <Textarea {...detailForm.register('description')} rows={3} />
                      </FormField>
                    </form>
                  </div>

                  <StudioSubTabs
                    className="api-col-sub-tabs"
                    tabClassName="api-col-sub-tab"
                    activeKey={subTab}
                    onChange={setSubTab}
                    items={[
                      { key: 'apis', label: `接口 (${steps.length})` },
                      { key: 'envs', label: `环境 (${colDraft.linkedEnvIds.length})` },
                      { key: 'cases', label: `用例 (${colDraft.linkedCaseIds.length})` },
                      { key: 'mock', label: `Mock (${colDraft.mockRules.filter((r) => r.enabled).length})` },
                    ]}
                  />

                  {subTab === 'apis' ? (
                    <>
                      <div className="api-col-apis-toolbar">
                        <span>共 {resolvedSteps.length} 个接口</span>
                        <Button size="sm" colors="primary" onClick={() => setAddOpen(true)}>
                          + 添加接口
                        </Button>
                        <Popover
                          trigger={
                            <Button
                              size="sm"
                              variant="bordered"
                              colors="primary"
                              disabled={!displayedSteps.length}
                            >
                              批量操作
                              <IconChevronDown size={14} className="ml-1 inline" />
                            </Button>
                          }
                        >
                          <div className="tree-node-menu">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedStepIds(displayedSteps.map((s) => s.request_id))
                              }
                            >
                              全选当前列表
                            </button>
                            <button
                              type="button"
                              disabled={!selectedStepIds.length}
                              onClick={() => setSelectedStepIds([])}
                            >
                              取消选择
                            </button>
                            <button
                              type="button"
                              disabled={!selectedStepIds.length}
                              onClick={() => openBatchDelayDialog()}
                            >
                              设置间隔 (ms)
                            </button>
                            <button
                              type="button"
                              className="is-danger"
                              disabled={!selectedStepIds.length}
                              onClick={() => batchRemoveSteps()}
                            >
                              批量删除
                            </button>
                          </div>
                        </Popover>
                        <Input
                          size="sm"
                          className="api-col-apis-search"
                          placeholder="搜索接口"
                          value={apiSearch}
                          onChange={(e) => {
                            setApiSearch(e.target.value)
                            setApisExpanded(false)
                          }}
                        />
                      </div>
                      <div className="api-col-step-table api-workbench-table-host">
                        <AppTable
                          rowKey="request_id"
                          columns={stepColumns}
                          dataSource={displayedSteps}
                          pagination={false}
                          selectedRowKeys={selectedStepIds}
                          onSelectedRowKeysChange={(keys) =>
                            setSelectedStepIds(keys.map(Number).filter((n) => Number.isFinite(n)))
                          }
                        />
                      </div>
                      {resolvedSteps.length > API_LIST_COLLAPSE_LIMIT ? (
                        <div className="api-col-apis-expand">
                          <Button
                            size="sm"
                            variant="light"
                            colors="primary"
                            onClick={() => setApisExpanded((v) => !v)}
                          >
                            {apisExpanded
                              ? '收起'
                              : `展开全部 (${resolvedSteps.length})`}
                          </Button>
                        </div>
                      ) : null}
                    </>
                  ) : subTab === 'envs' ? (
                    <div className="api-col-env-panel">
                      <FormField name="关联环境">
                        <MultiSelect
                          options={environments.map((e) => ({
                            label: e.name || `环境 ${e.id}`,
                            value: e.id,
                          }))}
                          value={colDraft.linkedEnvIds}
                          onChange={(v) =>
                            setColDraft((d) => ({
                              ...d,
                              linkedEnvIds: v.map(Number).filter((n) => Number.isFinite(n)),
                            }))
                          }
                          placeholder="选择关联环境"
                        />
                      </FormField>
                    </div>
                  ) : subTab === 'cases' ? (
                    <div className="api-col-case-panel">
                      <div className="api-col-apis-toolbar">
                        <span>共 {linkedCases.length} 个用例</span>
                        <Button
                          size="sm"
                          colors="primary"
                          onClick={() => {
                            setPickCaseIds([])
                            setAddCaseOpen(true)
                          }}
                        >
                          + 关联用例
                        </Button>
                        <Button size="sm" variant="light" colors="primary" onClick={syncCasesFromSteps}>
                          按接口匹配
                        </Button>
                        <Popover
                          trigger={
                            <Button
                              size="sm"
                              variant="bordered"
                              colors="primary"
                              disabled={!displayedCases.length}
                            >
                              批量操作
                              <IconChevronDown size={14} className="ml-1 inline" />
                            </Button>
                          }
                        >
                          <div className="tree-node-menu">
                            <button
                              type="button"
                              onClick={() => setSelectedCaseIds(displayedCases.map((c) => c.id))}
                            >
                              全选当前列表
                            </button>
                            <button
                              type="button"
                              disabled={!selectedCaseIds.length}
                              onClick={() => setSelectedCaseIds([])}
                            >
                              取消选择
                            </button>
                            <button
                              type="button"
                              className="is-danger"
                              disabled={!selectedCaseIds.length}
                              onClick={() => batchUnlinkCases()}
                            >
                              取消关联
                            </button>
                          </div>
                        </Popover>
                        <Input
                          size="sm"
                          className="api-col-apis-search"
                          placeholder="搜索用例名称 / 编号 / 路径"
                          value={caseSearch}
                          onChange={(e) => {
                            setCaseSearch(e.target.value)
                            setCasesExpanded(false)
                          }}
                        />
                      </div>
                      <div className="api-workbench-table-host">
                        <AppTable
                          rowKey="id"
                          pagination={false}
                          columns={caseColumns}
                          dataSource={displayedCases}
                          selectedRowKeys={selectedCaseIds}
                          onSelectedRowKeysChange={(keys) =>
                            setSelectedCaseIds(keys.map(Number).filter((n) => Number.isFinite(n)))
                          }
                        />
                      </div>
                      {filteredCases.length > API_LIST_COLLAPSE_LIMIT ? (
                        <div className="api-col-apis-expand">
                          <Button
                            size="sm"
                            variant="light"
                            colors="primary"
                            onClick={() => setCasesExpanded((v) => !v)}
                          >
                            {casesExpanded
                              ? '收起'
                              : `展开全部 (${filteredCases.length})`}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <div className="api-col-mock-panel">
                      <div className="api-col-mock-toolbar">
                        <label className="api-col-mock-switch">
                          <Switch
                            checked={colDraft.mockEnabled}
                            onCheckedChange={(v) =>
                              setColDraft((d) => ({ ...d, mockEnabled: v === true }))
                            }
                          />
                          <span>启用 Mock</span>
                        </label>
                        <Input
                          size="sm"
                          className="api-col-mock-path"
                          value={colDraft.mockBasePath}
                          onChange={(e) =>
                            setColDraft((d) => ({ ...d, mockBasePath: e.target.value }))
                          }
                          placeholder="Mock 路径"
                        />
                        <Button
                          size="sm"
                          variant="light"
                          colors="primary"
                          loading={mockSyncing}
                          onClick={async () => {
                            if (!selectedId) return
                            setMockSyncing(true)
                            try {
                              await ApiAutoMockAPI.syncMockRules(projectId, {
                                collection_id: selectedId,
                                mock_config: {
                                  enabled: colDraft.mockEnabled,
                                  tag: `col-${selectedId}`,
                                  base_path:
                                    colDraft.mockBasePath || defaultMockBasePath(selectedId),
                                },
                                rules: colDraft.mockRules.map((r, index) => ({
                                  rule_key: r.id,
                                  request_id: r.request_id,
                                  name: r.name,
                                  method: r.method,
                                  path_pattern: r.path,
                                  enabled: r.enabled,
                                  status_code: r.status_code,
                                  delay_ms: r.delay_ms,
                                  response_body: r.body,
                                  response_mode: r.response_mode || 'static',
                                  sort_order: index,
                                })),
                              })
                              const previewRes = await ApiAutoMockAPI.previewMockUrl(
                                projectId,
                                selectedId,
                              )
                              const preview =
                                (previewRes as { base_url?: string })?.base_url
                                || (previewRes as { data?: { base_url?: string } })?.data?.base_url
                                || ''
                              setMockPreviewUrl(preview)
                              toast.success('Mock 已同步')
                            } catch (error) {
                              toast.error(error instanceof Error ? error.message : '同步失败')
                            } finally {
                              setMockSyncing(false)
                            }
                          }}
                        >
                          同步 Mock
                        </Button>
                      </div>
                      {mockPreviewUrl ? (
                        <p className="tab-hint">
                          Mock 基址：<code>{mockPreviewUrl}</code>
                        </p>
                      ) : null}
                      <div className="api-workbench-table-host">
                        <AppTable
                          rowKey="id"
                          pagination={false}
                          dataSource={colDraft.mockRules}
                          columns={[
                            { title: '接口', dataIndex: 'name', ellipsis: true },
                            { title: '方法', dataIndex: 'method', width: 72 },
                            { title: '路径', dataIndex: 'path', ellipsis: true },
                            {
                              title: '状态码',
                              width: 88,
                              render: (_: unknown, row) => (
                                <Input
                                  type="number"
                                  size="sm"
                                  value={String(row.status_code)}
                                  onChange={(e) =>
                                    setColDraft((d) => ({
                                      ...d,
                                      mockRules: d.mockRules.map((r) =>
                                        r.id === row.id
                                          ? { ...r, status_code: Number(e.target.value) || 200 }
                                          : r,
                                      ),
                                    }))
                                  }
                                />
                              ),
                            },
                            {
                              title: '启用',
                              width: 72,
                              render: (_: unknown, row) => (
                                <Switch
                                  checked={row.enabled}
                                  onCheckedChange={(v) =>
                                    setColDraft((d) => ({
                                      ...d,
                                      mockRules: d.mockRules.map((r) =>
                                        r.id === row.id ? { ...r, enabled: v === true } : r,
                                      ),
                                    }))
                                  }
                                />
                              ),
                            },
                          ]}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          </section>
        ) : null}
      </div>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="新建集合"
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button
              colors="primary"
              loading={submitting}
              onClick={() => void submitCreate()}
            >
              保存
            </Button>
          </div>
        }
      >
        <form className="api-workbench__form" onSubmit={(e) => void submitCreate(e)}>
          <FormField name="名称" required>
            <Input {...createForm.register('name', { required: true })} />
          </FormField>
          <FormField name="编码">
            <Input {...createForm.register('code')} />
          </FormField>
          <FormField name="状态">
            <Controller
              control={createForm.control}
              name="collection_status"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  items={COLLECTION_STATUS_OPTIONS.map((o) => ({
                    id: o.id,
                    label: o.label,
                    value: o.value,
                  }))}
                  className="w-full"
                />
              )}
            />
          </FormField>
          <FormField name="描述">
            <Textarea {...createForm.register('description')} rows={2} />
          </FormField>
        </form>
      </Dialog>

      <Dialog
        open={addOpen}
        onOpenChange={(v) => {
          setAddOpen(v)
          if (!v) setPickIds([])
        }}
        title="添加接口到集合"
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" onClick={confirmAddSteps}>
              添加
            </Button>
          </div>
        }
      >
        {!availableRequests.length ? (
          <p className="tab-hint">暂无可添加接口（可能已全部加入，或项目下还没有接口）</p>
        ) : (
          <ul className="api-col-pick-list">
            {availableRequests.map((r) => (
              <li key={r.id} className="api-col-pick-list__item">
                <Checkbox
                  id={`col-pick-${r.id}`}
                  size="sm"
                  checked={pickIds.includes(r.id)}
                  onCheckedChange={(c) => togglePick(r.id, c === true)}
                >
                  <span className="api-col-pick-list__label">
                    <MethodChip method={r.method || 'GET'} />
                    <span>{r.name || `接口 #${r.id}`}</span>
                    <span className="tab-hint">{r.path || r.url_path || ''}</span>
                  </span>
                </Checkbox>
              </li>
            ))}
          </ul>
        )}
      </Dialog>

      <Dialog
        open={addCaseOpen}
        onOpenChange={(v) => {
          setAddCaseOpen(v)
          if (!v) setPickCaseIds([])
        }}
        title="关联用例到集合"
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" disabled={!pickCaseIds.length} onClick={confirmAddCases}>
              关联
            </Button>
          </div>
        }
      >
        {!addableCases.length ? (
          <p className="tab-hint">暂无可关联用例（可能已全部关联，或项目下还没有用例）</p>
        ) : (
          <ul className="api-col-pick-list">
            {addableCases.map((c) => (
              <li key={c.id} className="api-col-pick-list__item">
                <Checkbox
                  id={`col-case-pick-${c.id}`}
                  size="sm"
                  checked={pickCaseIds.includes(c.id)}
                  onCheckedChange={(checked) =>
                    setPickCaseIds((prev) =>
                      checked === true
                        ? [...prev, c.id]
                        : prev.filter((id) => id !== c.id),
                    )
                  }
                >
                  <span className="api-col-pick-list__label">
                    <MethodChip method={c.method || 'GET'} />
                    <span>{c.name || `用例 #${c.id}`}</span>
                    <span className="tab-hint">{c.api_path || ''}</span>
                  </span>
                </Checkbox>
              </li>
            ))}
          </ul>
        )}
      </Dialog>

      <Dialog
        open={delayOpen}
        onOpenChange={setDelayOpen}
        title="设置间隔"
        size="sm"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" onClick={confirmBatchDelay}>
              确定
            </Button>
          </div>
        }
      >
        <form
          className="api-workbench__form"
          onSubmit={(e) => {
            e.preventDefault()
            confirmBatchDelay()
          }}
        >
          <FormField name="执行前等待时间（毫秒）" required>
            <Input
              value={delayMs}
              onChange={(e) => setDelayMs(e.target.value)}
              placeholder="0"
              inputMode="numeric"
            />
          </FormField>
          <p className="tab-hint">
            将为已选中的 {selectedStepIds.length} 个接口统一设置执行前等待时间
          </p>
        </form>
      </Dialog>

      <Dialog
        open={logDetailOpen}
        onOpenChange={setLogDetailOpen}
        title="执行记录详情"
        size="lg"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                关闭
              </Button>
            </DialogClose>
          </div>
        }
      >
        <JsonCodeEditor
          readOnly
          value={JSON.stringify(logDetail, null, 2)}
          minHeight={360}
          className="app-code-editor--fill"
        />
      </Dialog>
    </div>
  )
}
