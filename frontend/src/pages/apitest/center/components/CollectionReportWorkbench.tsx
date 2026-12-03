import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiAutoCollectionAPI, ApiAutoEnvironmentAPI, ApiAutoRequestAPI, ApiAutoRunLogAPI, ApiAutoTestCaseAPI } from '@/api/apitest'
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCircleX,
  IconTrash,
} from '@tabler/icons-react'
import { echarts, type EChartsType } from '@/lib/echarts'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { useUserStore } from '@/store/useUserStore'
import { methodToneClass } from '../../utils/httpMethodCatalog'
import {
  buildReportTree,
  enrichCases,
  enrichSteps,
  normalizeReportRow,
  parseCollectionContext,
  reportTriggerForRow,
  resolveEnvironmentNames,
  rowDisplayStatus,
  uniqueApiRows,
  type CaseRow,
  type CollectionReportContext,
  type ReportListRow,
  type ReportTreeMode,
  type ReportTreeNode,
  type RunLogRaw,
  type StepRow,
  type TestCaseBrief,
} from '../../utils/reportHelpers'
import {
  formatDurationMs,
  formatIsoDateTime,
  runStatusLabel,
  runStatusToneForReport,
} from '../../utils/runDisplay'
import {
  defaultReportDraft,
  formatReportCode,
  loadReportDraft,
  REPORT_TRIGGER_OPTIONS,
  saveReportDraft,
  type ApiReportDraft,
} from '../../utils/useApiReportDraft'
import { unwrapArray } from '../../utils'
import { AsideSearch, MethodChip, StudioEmptyTip, StudioTree } from './studio'

const TREE_MODES: { key: ReportTreeMode; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'time', label: '按时间' },
  { key: 'task', label: '按任务' },
  { key: 'env', label: '按环境' },
]

const DETAIL_TABS = [
  { key: 'overview', label: '报告概览' },
  { key: 'cases', label: '用例详情' },
  { key: 'apis', label: '接口详情' },
  { key: 'requests', label: '请求详情' },
  { key: 'perf', label: '性能分析' },
  { key: 'errors', label: '错误分析' },
  { key: 'logs', label: '日志' },
] as const

type DetailTabKey = (typeof DETAIL_TABS)[number]['key']

function statusIcon(status: string) {
  if (status === 'success' || status === 'passed') return IconCircleCheck
  if (status === 'partial') return IconAlertTriangle
  return IconCircleX
}

export function CollectionReportWorkbench({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [loading, setLoading] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [rerunning, setRerunning] = useState(false)
  const [reportRows, setReportRows] = useState<ReportListRow[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [treeMode, setTreeMode] = useState<ReportTreeMode>('time')
  const [treeSearch, setTreeSearch] = useState('')
  const [detailTab, setDetailTab] = useState<DetailTabKey>('overview')
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null)
  const [draft, setDraft] = useState<ApiReportDraft>(defaultReportDraft())
  const [metaEditOpen, setMetaEditOpen] = useState(false)
  const [environments, setEnvironments] = useState<{ id: number; name?: string }[]>([])
  const [httpRequestMap, setHttpRequestMap] = useState(
    new Map<number, { name: string; method: string; url_path: string }>(),
  )
  const [testCaseMap, setTestCaseMap] = useState<Map<number, TestCaseBrief>>(new Map())
  const [collectionContext, setCollectionContext] = useState<CollectionReportContext>({
    linkedCaseIds: [],
    linkedEnvIds: [],
  })

  const userInfo = useUserStore((s) => s.userInfo)
  const currentUserName = useMemo(
    () => String(userInfo?.nickname || userInfo?.name || userInfo?.username || '当前用户'),
    [userInfo],
  )

  const trendRef = useRef<HTMLDivElement>(null)
  const resultPieRef = useRef<HTMLDivElement>(null)
  const statusPieRef = useRef<HTMLDivElement>(null)
  const chartsRef = useRef<EChartsType[]>([])
  const reportRowsRef = useRef(reportRows)
  reportRowsRef.current = reportRows
  const initChartsRef = useRef<() => void>(() => {})
  const selectedIdRef = useRef<number | null>(null)
  selectedIdRef.current = selectedId

  const selectedRow = useMemo(
    () => reportRows.find((r) => r.id === selectedId) ?? null,
    [reportRows, selectedId],
  )

  const collectionReports = useMemo(
    () => reportRows.filter((r) => r.collection_id != null),
    [reportRows],
  )

  const filteredReports = useMemo(() => {
    const q = treeSearch.trim().toLowerCase()
    if (!q) return collectionReports
    return collectionReports.filter((r) => {
      const hay = [
        r.collection_name,
        formatIsoDateTime(r.created_at),
        formatReportCode(r.id, r.created_at),
      ]
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [collectionReports, treeSearch])

  const reportTree = useMemo(
    () => buildReportTree(filteredReports, treeMode, projectId),
    [filteredReports, treeMode, projectId],
  )

  const snap = detail?.response_snapshot as Record<string, unknown> | undefined
  const rawSteps = Array.isArray(snap?.steps) ? snap!.steps : []

  const enrichedSteps = useMemo(
    () => enrichSteps(rawSteps, httpRequestMap),
    [rawSteps, httpRequestMap],
  )

  const caseRows = useMemo(
    () => enrichCases(collectionContext.linkedCaseIds, testCaseMap, enrichedSteps),
    [collectionContext.linkedCaseIds, testCaseMap, enrichedSteps],
  )

  const apiRows = useMemo(() => uniqueApiRows(enrichedSteps), [enrichedSteps])

  const envNameMap = useMemo(
    () => new Map(environments.map((e) => [e.id, e.name || `环境 #${e.id}`])),
    [environments],
  )

  const environmentLabel = useMemo(
    () => resolveEnvironmentNames(detail, selectedRow, collectionContext.linkedEnvIds, envNameMap),
    [detail, selectedRow, collectionContext.linkedEnvIds, envNameMap],
  )

  const executorLabel = useMemo(() => {
    if (!draft.executor || draft.executor === '当前用户') return currentUserName
    return draft.executor
  }, [currentUserName, draft.executor])

  const failedSteps = useMemo(() => enrichedSteps.filter((r) => !r.ok), [enrichedSteps])
  const stepSummary = useMemo(() => {
    const caseTotal = collectionContext.linkedCaseIds.length
    if (caseTotal > 0) {
      const caseFailed = caseRows.filter((r) => !r.ok && !r.skipped).length
      return { total: caseTotal, failed: caseFailed }
    }
    if (selectedRow?.total_steps != null) {
      return {
        total: Number(selectedRow.total_steps) || 0,
        failed: Number(selectedRow.failed_steps) || 0,
      }
    }
    return { total: enrichedSteps.length, failed: failedSteps.length }
  }, [caseRows, collectionContext.linkedCaseIds.length, selectedRow, enrichedSteps.length, failedSteps.length])

  const displayStatus = useMemo(() => {
    if (selectedRow) return rowDisplayStatus(selectedRow)
    if (stepSummary.total > 0 && stepSummary.failed > 0 && stepSummary.failed < stepSummary.total) {
      return 'partial'
    }
    if (stepSummary.failed > 0) return 'failed'
    return 'success'
  }, [selectedRow, stepSummary])

  const passedCount = Math.max(0, stepSummary.total - stepSummary.failed)
  const passRate = stepSummary.total
    ? Math.round((passedCount / stepSummary.total) * 1000) / 10
    : 0

  const disposeCharts = useCallback(() => {
    chartsRef.current.forEach((c) => c.dispose())
    chartsRef.current = []
  }, [])

  const initCharts = useCallback(() => {
    disposeCharts()
    if (detailTab !== 'overview') return
    const recent = collectionReports
      .filter((r) => r.collection_id === selectedRow?.collection_id)
      .slice(0, 7)
      .reverse()
    if (trendRef.current && recent.length) {
      const c = echarts.init(trendRef.current)
      c.setOption({
        tooltip: { trigger: 'axis' },
        legend: { data: ['通过', '失败'], bottom: 0 },
        grid: { left: 40, right: 16, top: 24, bottom: 40 },
        xAxis: {
          type: 'category',
          data: recent.map((r) => formatIsoDateTime(r.created_at).slice(5, 16)),
        },
        yAxis: { type: 'value', minInterval: 1 },
        series: [
          {
            name: '通过',
            type: 'line',
            smooth: true,
            data: recent.map((r) =>
              Math.max(0, Number(r.total_steps || 0) - Number(r.failed_steps || 0)),
            ),
            itemStyle: { color: '#10b981' },
          },
          {
            name: '失败',
            type: 'line',
            smooth: true,
            data: recent.map((r) => Number(r.failed_steps || 0)),
            itemStyle: { color: '#ef4444' },
          },
        ],
      })
      chartsRef.current.push(c)
    }
    if (resultPieRef.current && passedCount + stepSummary.failed > 0) {
      const c = echarts.init(resultPieRef.current)
      c.setOption({
        tooltip: { trigger: 'item' },
        series: [
          {
            type: 'pie',
            radius: ['42%', '68%'],
            data: [
              { name: '通过', value: passedCount, itemStyle: { color: '#10b981' } },
              { name: '失败', value: stepSummary.failed, itemStyle: { color: '#ef4444' } },
            ],
          },
        ],
      })
      chartsRef.current.push(c)
    }
    if (statusPieRef.current) {
      const codeMap: Record<string, number> = { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0, other: 0 }
      for (const row of enrichedSteps) {
        const sc = Number(row.status_code)
        if (!sc) {
          codeMap.other += 1
          continue
        }
        if (sc < 300) codeMap['2xx'] += 1
        else if (sc < 400) codeMap['3xx'] += 1
        else if (sc < 500) codeMap['4xx'] += 1
        else codeMap['5xx'] += 1
      }
      const c = echarts.init(statusPieRef.current)
      c.setOption({
        tooltip: { trigger: 'item' },
        series: [
          {
            type: 'pie',
            radius: ['42%', '68%'],
            data: Object.entries(codeMap)
              .filter(([, v]) => v > 0)
              .map(([name, value]) => ({ name, value })),
          },
        ],
      })
      chartsRef.current.push(c)
    }
  }, [
    collectionReports,
    detailTab,
    disposeCharts,
    enrichedSteps,
    passedCount,
    selectedRow?.collection_id,
    stepSummary.failed,
  ])

  initChartsRef.current = initCharts

  const loadCollectionContext = useCallback(async (collectionId: number) => {
    try {
      const col = (await ApiAutoCollectionAPI.detailCollection(collectionId)) as Record<string, unknown>
      setCollectionContext(parseCollectionContext(col))
    } catch {
      setCollectionContext({ linkedCaseIds: [], linkedEnvIds: [] })
    }
  }, [])

  const loadDetail = useCallback(async (runLogId: number) => {
    setDetailLoading(true)
    try {
      const res = (await ApiAutoRunLogAPI.detailRunLog(runLogId)) as Record<string, unknown>
      setDetail(res)
      const row = reportRowsRef.current.find((r) => r.id === runLogId)
      const snap = res.response_snapshot as Record<string, unknown> | undefined
      const collectionId = Number(
        row?.collection_id ?? snap?.collection_id ?? res.target_id ?? 0,
      )
      if (Number.isFinite(collectionId) && collectionId > 0) {
        await loadCollectionContext(collectionId)
      } else {
        setCollectionContext({ linkedCaseIds: [], linkedEnvIds: [] })
      }
      const d = loadReportDraft(
        projectId,
        runLogId,
        String(row?.collection_name || res.target_name || ''),
        currentUserName,
      )
      if (!d.title) d.title = String(row?.collection_name || '测试报告')
      setDraft({ ...d })
      window.setTimeout(() => initChartsRef.current(), 0)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载详情失败')
      setDetail(null)
      setCollectionContext({ linkedCaseIds: [], linkedEnvIds: [] })
    } finally {
      setDetailLoading(false)
    }
  }, [currentUserName, loadCollectionContext, projectId])

  const loadReports = useCallback(async () => {
    setLoading(true)
    try {
      const envList = unwrapArray<{ id: number; name?: string }>(
        await ApiAutoEnvironmentAPI.listEnvironment({ project_id: projectId }),
      )
      const envMap = new Map(envList.map((e) => [e.id, e.name || `环境 #${e.id}`]))
      const list = unwrapArray<RunLogRaw>(
        await ApiAutoRunLogAPI.listRunLog({ project_id: projectId,  limit: 200, run_type: 'collection' }),
      )
      const normalized = list.map((row) => normalizeReportRow(row, envMap))
      reportRowsRef.current = normalized
      setReportRows(normalized)
      const prevId = selectedIdRef.current
      if (prevId && normalized.some((r) => r.id === prevId)) {
        await loadDetail(prevId)
      } else if (normalized.length) {
        const first = normalized.find((r) => r.collection_id != null) || normalized[0]
        setSelectedId(first.id)
        setDetailTab('overview')
        await loadDetail(first.id)
      } else {
        setSelectedId(null)
        setDetail(null)
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载报告失败')
      reportRowsRef.current = []
      setReportRows([])
    } finally {
      setLoading(false)
    }
  }, [loadDetail, projectId])

  const loadRequests = useCallback(async () => {
    try {
      const list = unwrapArray<{ id: number; name: string; method: string; url_path?: string; path?: string }>(
        await ApiAutoRequestAPI.listRequest({ project_id: projectId }),
      )
      const map = new Map<number, { name: string; method: string; url_path: string }>()
      for (const r of list) {
        map.set(r.id, {
          name: r.name,
          method: r.method,
          url_path: r.url_path || r.path || '/',
        })
      }
      setHttpRequestMap(map)
    } catch {
      setHttpRequestMap(new Map())
    }
  }, [projectId])

  const loadEnvironments = useCallback(async () => {
    try {
      setEnvironments(
        unwrapArray<{ id: number; name?: string }>(await ApiAutoEnvironmentAPI.listEnvironment({ project_id: projectId })),
      )
    } catch {
      setEnvironments([])
    }
  }, [projectId])

  const loadTestCases = useCallback(async () => {
    try {
      const list = unwrapArray<TestCaseBrief>(await ApiAutoTestCaseAPI.listTestCase({ project_id: projectId }))
      const map = new Map<number, TestCaseBrief>()
      for (const row of list) map.set(row.id, row)
      setTestCaseMap(map)
    } catch {
      setTestCaseMap(new Map())
    }
  }, [projectId])

  useEffect(() => {
    void loadRequests()
    void loadEnvironments()
    void loadTestCases()
  }, [loadEnvironments, loadRequests, loadTestCases, reloadToken])

  useEffect(() => {
    void loadReports()
    return () => disposeCharts()
  }, [disposeCharts, loadReports, reloadToken])

  useEffect(() => {
    if (detailTab === 'overview') initCharts()
  }, [detailTab, detail, selectedId, initCharts])

  const selectReport = (row: ReportListRow) => {
    setSelectedId(row.id)
    setDetailTab('overview')
    void loadDetail(row.id)
  }

  const rerunReport = async () => {
    const cid = selectedRow?.collection_id
    if (!cid) return
    const envId = selectedRow?.environment_id ?? environments[0]?.id
    setRerunning(true)
    try {
      await ApiAutoCollectionAPI.runCollection(cid, {
        environment_id: envId,
        extra_vars: {},
      })
      toast.success('已重新提交执行')
      await loadReports()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '执行失败')
    } finally {
      setRerunning(false)
    }
  }

  const deleteReport = () => {
    if (!selectedRow) return
    confirm({
      title: '删除报告',
      content: `确认删除「${selectedRow.collection_name || `报告 #${selectedRow.id}`}」的执行记录？`,
      okType: 'danger',
      onOk: async () => {
        try {
          await ApiAutoRunLogAPI.deleteRunLog([selectedRow.id])
          toast.success('已删除')
          await loadReports()
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '删除失败')
        }
      },
    })
  }

  const stepColumns = useMemo<DataColumn<StepRow>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      {
        title: '方法',
        dataIndex: 'method',
        width: 80,
        render: (v: string) => <MethodChip method={v || 'GET'} />,
      },
      { title: '路径', dataIndex: 'path', ellipsis: true },
      {
        title: '结果',
        dataIndex: 'ok',
        width: 80,
        render: (v: boolean, row: StepRow) => (
          <Tag size="sm" bordered colors={row.skipped ? 'warning' : v ? 'secondary' : 'danger'}>
            {row.skipped ? '跳过' : v ? '通过' : '失败'}
          </Tag>
        ),
      },
      { title: '耗时(ms)', dataIndex: 'duration_ms', width: 96 },
      { title: '错误', dataIndex: 'error', ellipsis: true },
    ],
    [],
  )

  const caseColumns = useMemo<DataColumn<CaseRow>[]>(
    () => [
      { title: '用例编号', dataIndex: 'code', width: 120 },
      { title: '用例名称', dataIndex: 'name', ellipsis: true },
      { title: '优先级', dataIndex: 'priority', width: 88, render: (v?: string) => v || '—' },
      {
        title: '结果',
        dataIndex: 'ok',
        width: 80,
        render: (v: boolean, row: CaseRow) => (
          <Tag size="sm" bordered colors={row.skipped ? 'warning' : v ? 'secondary' : 'danger'}>
            {row.skipped ? '跳过' : v ? '通过' : '失败'}
          </Tag>
        ),
      },
      { title: '耗时(ms)', dataIndex: 'duration_ms', width: 96 },
      { title: '错误', dataIndex: 'error', ellipsis: true },
    ],
    [],
  )

  const requestColumns = useMemo<DataColumn<StepRow>[]>(
    () => [
      {
        title: '序号',
        dataIndex: 'step_index',
        width: 64,
        render: (v?: number, _row?: StepRow, index?: number) => (v != null ? v + 1 : (index ?? 0) + 1),
      },
      { title: '步骤名称', dataIndex: 'step_name', ellipsis: true },
      { title: '请求 URL', dataIndex: 'request_url', ellipsis: true },
      {
        title: '方法',
        dataIndex: 'method',
        width: 80,
        render: (v: string) => <MethodChip method={v || 'GET'} />,
      },
      {
        title: '状态码',
        dataIndex: 'status_code',
        width: 80,
        render: (v?: number | null) => (v != null ? v : '—'),
      },
      {
        title: '结果',
        dataIndex: 'ok',
        width: 80,
        render: (v: boolean, row: StepRow) => (
          <Tag size="sm" bordered colors={row.skipped ? 'warning' : v ? 'secondary' : 'danger'}>
            {row.skipped ? '跳过' : v ? '通过' : '失败'}
          </Tag>
        ),
      },
      { title: '耗时(ms)', dataIndex: 'duration_ms', width: 96 },
      { title: '错误', dataIndex: 'error', ellipsis: true },
    ],
    [],
  )

  const perfColumns = useMemo<DataColumn<StepRow>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      {
        title: '方法',
        dataIndex: 'method',
        width: 80,
        render: (v: string) => <MethodChip method={v || 'GET'} />,
      },
      { title: '路径', dataIndex: 'path', ellipsis: true },
      { title: '耗时(ms)', dataIndex: 'duration_ms', width: 96 },
      {
        title: '状态码',
        dataIndex: 'status_code',
        width: 80,
        render: (v?: number | null) => (v != null ? v : '—'),
      },
      {
        title: '结果',
        dataIndex: 'ok',
        width: 80,
        render: (v: boolean) => (
          <Tag size="sm" bordered colors={v ? 'secondary' : 'danger'}>
            {v ? '通过' : '失败'}
          </Tag>
        ),
      },
    ],
    [],
  )

  const errorColumns = useMemo<DataColumn<StepRow>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '路径', dataIndex: 'path', ellipsis: true },
      {
        title: '方法',
        dataIndex: 'method',
        width: 80,
        render: (v: string) => <MethodChip method={v || 'GET'} />,
      },
      {
        title: '状态码',
        dataIndex: 'status_code',
        width: 80,
        render: (v?: number | null) => (v != null ? v : '—'),
      },
      { title: '错误信息', dataIndex: 'error', ellipsis: true },
      { title: '耗时(ms)', dataIndex: 'duration_ms', width: 96 },
    ],
    [],
  )

  const perfRows = useMemo(
    () => [...enrichedSteps].sort((a, b) => Number(b.duration_ms) - Number(a.duration_ms)),
    [enrichedSteps],
  )

  const StatusIcon = statusIcon(displayStatus)
  const reportTitle = draft.title || selectedRow?.collection_name || '测试报告'

  const renderTreeNode = (node: ReportTreeNode) => {
    if (node.isGroup) {
      const count = node.children?.length ?? 0
      const label =
        node.key === 'all'
          ? `全部报告 (${count})`
          : node.key.startsWith('task-')
            ? `${node.key.slice(5)} (${count})`
            : node.key.startsWith('env-')
              ? `${node.key.slice(4)} (${count})`
              : node.key.startsWith('day-')
                ? `${node.key.slice(4)} (${count})`
                : `分组 (${count})`
      return <span className="api-report-tree-group">{label}</span>
    }
    const row = node.row
    if (!row) return null
    const status = rowDisplayStatus(row)
    return (
      <div className="api-report-tree-item">
        <div className="api-report-tree-item__main">
          <span className="api-report-tree-item__time">
            {formatIsoDateTime(row.created_at).slice(0, 16)}
          </span>
          <Tag size="sm" bordered colors={runStatusToneForReport(status)}>
            {runStatusLabel(status)}
          </Tag>
        </div>
        <div className="api-report-tree-item__name">{row.collection_name || `报告 #${row.id}`}</div>
        <div className="api-report-tree-item__sub">{reportTriggerForRow(projectId, row)}</div>
      </div>
    )
  }

  return (
    <div className="api-report-page">
      <div className="api-report-workbench">
        <aside className="studio-aside api-report-aside">
          <div className="api-report-aside__head">
            <span className="api-report-aside__title">报告列表</span>
            <Button
              size="sm"
              colors="primary"
              onClick={() => toast.info('报告由集合执行自动生成，请在「接口集合」中运行集合')}
            >
              + 新建报告
            </Button>
          </div>
          <div className="aside-toolbar">
            <AsideSearch value={treeSearch} onChange={setTreeSearch} placeholder="搜索报告" />
          </div>
          <div className="api-report-tree-modes">
            {TREE_MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                className={`api-report-mode-btn${treeMode === m.key ? ' active' : ''}`}
                onClick={() => setTreeMode(m.key)}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="api-report-tree-scroll">
            {loading && !reportRows.length ? (
              <StudioEmptyTip>加载中…</StudioEmptyTip>
            ) : !reportTree.length || !filteredReports.length ? (
              <StudioEmptyTip>暂无集合执行报告</StudioEmptyTip>
            ) : (
              <StudioTree
                nodes={reportTree}
                selectedKey={selectedId ? `run-${selectedId}` : undefined}
                onSelect={(node) => {
                  if (node.runId && node.row) selectReport(node.row)
                }}
                renderNode={renderTreeNode}
              />
            )}
          </div>
          <div className="api-report-aside__foot">
            <span className="api-report-bin">
              <IconTrash size={14} /> 回收站
            </span>
          </div>
        </aside>

        <section className={`api-report-detail${!selectedRow ? ' is-empty' : ''}`}>
          {!selectedRow ? (
            <StudioEmptyTip>请选择报告查看详情</StudioEmptyTip>
          ) : (
            <>
              <header className="api-report-detail__head">
                <div className="api-report-detail__title-row">
                  <StatusIcon
                    className={`api-report-detail__ico is-${displayStatus === 'success' || displayStatus === 'passed' ? 'success' : displayStatus === 'partial' ? 'partial' : 'fail'}`}
                    size={22}
                  />
                  <h2 className="api-report-detail__title">{reportTitle}</h2>
                  <Tag size="sm" bordered colors={runStatusToneForReport(displayStatus)}>
                    {runStatusLabel(displayStatus)}
                  </Tag>
                </div>
                <div className="api-report-detail__actions">
                  <Button size="sm" variant="bordered" colors="primary" onClick={() => setMetaEditOpen(true)}>
                    编辑元数据
                  </Button>
                  <Button
                    size="sm"
                    variant="bordered"
                    colors="secondary"
                    loading={rerunning}
                    disabled={!selectedRow.collection_id}
                    onClick={() => void rerunReport()}
                  >
                    重新执行
                  </Button>
                  <Button
                    size="sm"
                    variant="bordered"
                    colors="primary"
                    onClick={() =>
                      void navigator.clipboard
                        .writeText(JSON.stringify(detail, null, 2))
                        .then(() => toast.success('已复制'))
                    }
                  >
                    导出报告
                  </Button>
                  <Button size="sm" variant="bordered" colors="danger" onClick={deleteReport}>
                    删除
                  </Button>
                </div>
              </header>

              {detailLoading ? (
                <div className="api-report-loading tab-hint tab-hint--padded">加载中…</div>
              ) : detail ? (
                <>
                  <div className="api-report-meta">
                    <div className="api-report-meta__grid">
                      <span>
                        <b>报告编号</b>
                        {formatReportCode(selectedRow.id, selectedRow.created_at)}
                      </span>
                      <span>
                        <b>执行环境</b>
                        {environmentLabel}
                      </span>
                      <span>
                        <b>触发方式</b>
                        {REPORT_TRIGGER_OPTIONS.find((o) => o.value === draft.trigger)?.label}
                      </span>
                      <span>
                        <b>执行人</b>
                        {executorLabel}
                      </span>
                      <span>
                        <b>开始时间</b>
                        {formatIsoDateTime(String(detail.created_time || selectedRow.created_at || ''))}
                      </span>
                      <span>
                        <b>总耗时</b>
                        {formatDurationMs(
                          Number(detail.duration_ms ?? selectedRow.duration_ms ?? 0) || null,
                        )}
                      </span>
                    </div>
                    <p className="api-report-meta__desc">{draft.description || '—'}</p>
                  </div>

                  <div className="api-report-sub-tabs">
                    {DETAIL_TABS.map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        className={`api-report-sub-tab${detailTab === t.key ? ' active' : ''}`}
                        onClick={() => setDetailTab(t.key)}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="api-report-detail__scroll">
                    {detailTab === 'overview' ? (
                      <>
                        <div className="api-report-kpis">
                          {[
                            { label: '用例总数', value: stepSummary.total, tone: '' },
                            {
                              label: '通过',
                              value: passedCount,
                              sub: `${passRate}%`,
                              tone: 'tone-pass',
                            },
                            { label: '失败', value: stepSummary.failed, tone: 'tone-fail' },
                          ].map((k) => (
                            <div key={k.label} className={`api-report-kpi ${k.tone}`}>
                              <span className="api-report-kpi__label">{k.label}</span>
                              <span className="api-report-kpi__val">{k.value}</span>
                              {'sub' in k && k.sub ? (
                                <span className="api-report-kpi__sub">{k.sub}</span>
                              ) : null}
                            </div>
                          ))}
                        </div>
                        <div className="api-report-charts">
                          <div className="api-report-chart-card">
                            <div className="api-report-chart-card__title">用例执行结果趋势（近 7 次）</div>
                            <div ref={trendRef} className="api-report-chart" />
                          </div>
                          <div className="api-report-chart-card">
                            <div className="api-report-chart-card__title">用例执行结果分布</div>
                            <div ref={resultPieRef} className="api-report-chart api-report-chart--pie" />
                          </div>
                          <div className="api-report-chart-card">
                            <div className="api-report-chart-card__title">接口响应状态码分布</div>
                            <div ref={statusPieRef} className="api-report-chart api-report-chart--pie" />
                          </div>
                        </div>
                        <div className="api-report-fail-card">
                          <div className="api-report-chart-card__title">失败用例 TOP 5</div>
                          <AppTable
                            rowKey={caseRows.length ? 'case_id' : 'uid'}
                            dataSource={
                              (caseRows.length
                                ? caseRows.filter((r) => !r.ok && !r.skipped).slice(0, 5)
                                : failedSteps.slice(0, 5)) as StepRow[]
                            }
                            pagination={false}
                            columns={
                              caseRows.length
                                ? [
                                    { title: '用例编号', dataIndex: 'code', width: 120 },
                                    { title: '用例名称', dataIndex: 'name', ellipsis: true },
                                    { title: '错误信息', dataIndex: 'error', ellipsis: true },
                                  ]
                                : [
                                    { title: '步骤/接口', dataIndex: 'name', ellipsis: true },
                                    { title: '路径', dataIndex: 'path', ellipsis: true },
                                    {
                                      title: '方法',
                                      dataIndex: 'method',
                                      width: 80,
                                      render: (m: string) => (
                                        <span className={`method-chip ${methodToneClass(m)}`}>{m}</span>
                                      ),
                                    },
                                    { title: '错误信息', dataIndex: 'error', ellipsis: true },
                                  ]
                            }
                          />
                        </div>
                      </>
                    ) : null}

                    {detailTab === 'cases' ? (
                      caseRows.length ? (
                        <AppTable
                          key="cases"
                          rowKey="case_id"
                          dataSource={caseRows}
                          pagination={false}
                          columns={caseColumns}
                        />
                      ) : (
                        <StudioEmptyTip>该集合未关联用例</StudioEmptyTip>
                      )
                    ) : null}

                    {detailTab === 'apis' ? (
                      <AppTable
                        key="apis"
                        rowKey="request_id"
                        dataSource={apiRows}
                        pagination={false}
                        columns={stepColumns}
                      />
                    ) : null}

                    {detailTab === 'requests' ? (
                      <AppTable
                        key="requests"
                        rowKey="uid"
                        dataSource={enrichedSteps}
                        pagination={false}
                        columns={requestColumns}
                      />
                    ) : null}

                    {detailTab === 'perf' ? (
                      <AppTable
                        key="perf"
                        rowKey="uid"
                        dataSource={perfRows}
                        pagination={false}
                        columns={perfColumns}
                      />
                    ) : null}

                    {detailTab === 'errors' ? (
                      failedSteps.length ? (
                        <AppTable
                          key="errors"
                          rowKey="uid"
                          dataSource={failedSteps}
                          pagination={false}
                          columns={errorColumns}
                        />
                      ) : (
                        <StudioEmptyTip>暂无失败记录</StudioEmptyTip>
                      )
                    ) : null}

                    {detailTab === 'logs' ? (
                      <JsonCodeEditor
                        readOnly
                        value={JSON.stringify(
                          {
                            request_snapshot: detail.request_snapshot,
                            response_snapshot: detail.response_snapshot,
                            error_message: detail.error_message,
                          },
                          null,
                          2,
                        )}
                        minHeight={360}
                        className="app-code-editor--fill"
                      />
                    ) : null}
                  </div>
                </>
              ) : null}
            </>
          )}
        </section>
      </div>

      <Dialog
        open={metaEditOpen}
        onOpenChange={setMetaEditOpen}
        title="编辑报告元数据"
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
              onClick={() => {
                if (!selectedId) return
                saveReportDraft(projectId, selectedId, draft)
                toast.success('已保存')
                setMetaEditOpen(false)
              }}
            >
              保存
            </Button>
          </div>
        }
      >
        <form className="api-workbench__form">
          <FormField name="报告标题">
            <Input
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            />
          </FormField>
          <FormField name="报告描述">
            <Textarea
              rows={3}
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
            />
          </FormField>
          <FormField name="触发方式">
            <Select
              value={draft.trigger}
              onValueChange={(v) => setDraft((d) => ({ ...d, trigger: v as ApiReportDraft['trigger'] }))}
              items={REPORT_TRIGGER_OPTIONS.map((o) => ({
                id: o.value,
                label: o.label,
                value: o.value,
              }))}
              className="w-full"
            />
          </FormField>
          <FormField name="执行人">
            <Input
              value={draft.executor}
              onChange={(e) => setDraft((d) => ({ ...d, executor: e.target.value }))}
            />
          </FormField>
        </form>
      </Dialog>
    </div>
  )
}
