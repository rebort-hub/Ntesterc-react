import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  IconCalendarEvent,
  IconChartLine,
  IconCircleCheck,
  IconCircleX,
  IconSearch,
} from '@tabler/icons-react'
import { UiAutoJobAPI, UiAutoReportAPI } from '@/api/uitest'
import AppTableCard from '@/components/core/cards/AppTableCard'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { ToolbarButton } from '@/components/core/toolbar'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import DateRangePicker from '@/components/ntestercui/DateRangePicker'
import { EMPTY_DATE_RANGE, type DateRangeValue } from '@/components/ntestercui/shared/rangeUtils'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '@/constants/pagination'
import type { UiAutoJob } from '@/api/uitest/types'
import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import toast from '@/utils/core/toast'
import { confirm } from '@/utils/core/modal'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { UiAutomationPageShell } from '../components/UiAutomationPageShell'
import { useUiAutomationProjectScope } from '../hooks/useUiAutomationProjectScope'
import { runStatusTone, uiJobStatusLabel, unwrapPageItems } from '../utils'
import { ExecutionDetailDialog } from './components/ExecutionDetailDialog'
import {
  buildJobListQuery,
  computeExecutionStats,
  enrichJobsWithRuntime,
  executionResultLabel,
  executionResultTone,
  filterHistoryRows,
  filterRunningRows,
  formatJobEnvironment,
  jobCaseCount,
  jobExecutorName,
  jobPassRate,
  parseJobSummary,
  passRateTone,
  unwrapPageResult,
} from './utils'

const ALL_STATUS = '__all__'
const HISTORY_STATUSES = [
  { id: ALL_STATUS, label: '全部结果', value: ALL_STATUS },
  { id: 'passed', label: '通过', value: 'passed' },
  { id: 'failed', label: '失败', value: 'failed' },
  { id: 'cancelled', label: '已取消', value: 'cancelled' },
]

type JobRow = UiAutoJob & { created_by?: { name?: string } | null }

function StatCard({
  icon,
  tone,
  label,
  value,
  trend,
}: {
  icon: ReactNode
  tone: 'blue' | 'green' | 'red' | 'purple'
  label: string
  value: string
  trend?: string | null
}) {
  return (
    <div className={`ui-exec-center__stat ui-exec-center__stat--${tone}`}>
      <div className="ui-exec-center__stat-icon">{icon}</div>
      <div className="ui-exec-center__stat-body">
        <span className="ui-exec-center__stat-label">{label}</span>
        <strong className="ui-exec-center__stat-value">{value}</strong>
        {trend ? <span className="ui-exec-center__stat-trend">{trend}</span> : null}
      </div>
    </div>
  )
}

export default function UiAutomationExecutionPage() {
  const scope = useUiAutomationProjectScope()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState<'running' | 'history' | 'recycle'>('history')
  const [loading, setLoading] = useState(false)
  const [statsLoading, setStatsLoading] = useState(false)
  const [rows, setRows] = useState<JobRow[]>([])
  const [statsRows, setStatsRows] = useState<JobRow[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState({ current: 1, pageSize: DEFAULT_PAGE_SIZE })
  const [keyword, setKeyword] = useState('')
  const [keywordDraft, setKeywordDraft] = useState('')
  const [dateRange, setDateRange] = useState<DateRangeValue>(EMPTY_DATE_RANGE)
  const [statusFilter, setStatusFilter] = useState(ALL_STATUS)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailJobId, setDetailJobId] = useState<number | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportText, setReportText] = useState('')
  const [rerunningId, setRerunningId] = useState<number | null>(null)

  const stats = useMemo(() => computeExecutionStats(statsRows), [statsRows])

  const loadStats = useCallback(async () => {
    if (!scope.projectId || tab !== 'history') {
      setStatsRows([])
      return
    }
    setStatsLoading(true)
    try {
      const res = await UiAutoJobAPI.listJob(
        buildJobListQuery({
          projectId: scope.projectId,
          pageNo: 1,
          pageSize: MAX_PAGE_SIZE,
          keyword,
          status: statusFilter,
          dateStart: dateRange.startDate || undefined,
          dateEnd: dateRange.endDate || undefined,
        }),
      )
      const { items } = unwrapPageResult<JobRow>(res)
      setStatsRows(filterHistoryRows(items))
    } catch {
      setStatsRows([])
    } finally {
      setStatsLoading(false)
    }
  }, [dateRange.endDate, dateRange.startDate, keyword, scope.projectId, statusFilter, tab])

  const load = useCallback(async () => {
    if (!scope.projectId) {
      setRows([])
      setTotal(0)
      return
    }
    setLoading(true)
    try {
      const isRecycle = tab === 'recycle'
      const res = await UiAutoJobAPI.listJob(
        buildJobListQuery({
          projectId: scope.projectId,
          pageNo: tab === 'running' ? 1 : page.current,
          pageSize: tab === 'running' ? MAX_PAGE_SIZE : page.pageSize,
          keyword: tab === 'history' || isRecycle ? keyword : undefined,
          status: tab === 'history' ? statusFilter : undefined,
          dateStart: tab === 'history' || isRecycle ? dateRange.startDate || undefined : undefined,
          dateEnd: tab === 'history' || isRecycle ? dateRange.endDate || undefined : undefined,
          isRecycled: isRecycle,
        }),
      )
      const { items, total: listTotal } = unwrapPageResult<JobRow>(res)
      if (tab === 'running') {
        const filtered = await enrichJobsWithRuntime(filterRunningRows(items), (id) =>
          UiAutoJobAPI.jobRuntime(id),
        )
        setRows(filtered)
        setTotal(filtered.length)
        return
      }
      if (tab === 'recycle') {
        setRows(items)
        setTotal(listTotal)
        return
      }
      const historyRows = await enrichJobsWithRuntime(filterHistoryRows(items), (id) =>
        UiAutoJobAPI.jobRuntime(id),
      )
      setRows(historyRows)
      setTotal(listTotal)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载执行记录失败')
      setRows([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [
    dateRange.endDate,
    dateRange.startDate,
    keyword,
    page.current,
    page.pageSize,
    scope.projectId,
    statusFilter,
    tab,
  ])

  const openDetail = useCallback(
    (jobId: number) => {
      setDetailJobId(jobId)
      setDetailOpen(true)
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set('jobId', String(jobId))
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const closeDetail = useCallback(
    (open: boolean) => {
      setDetailOpen(open)
      if (!open) {
        setDetailJobId(null)
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev)
            next.delete('jobId')
            return next
          },
          { replace: true },
        )
      }
    },
    [setSearchParams],
  )

  const viewReport = useCallback(
    async (row: JobRow) => {
      if (!scope.projectId) return
      try {
        const res = await UiAutoReportAPI.listReport({
          project_id: scope.projectId,
          job_id: row.id,
          page_no: 1,
          page_size: 1,
        })
        const reports = unwrapPageItems<{ id: number }>(res)
        if (!reports.length) {
          toast.info('该任务尚未生成报告')
          return
        }
        const detail = await UiAutoReportAPI.detailReport(reports[0].id)
        setReportText(JSON.stringify(detail, null, 2))
        setReportOpen(true)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '加载报告失败')
      }
    },
    [scope.projectId],
  )

  const rerunJob = useCallback(
    async (row: JobRow) => {
      if (!scope.projectId) return
      const summary = parseJobSummary(row.result_summary)
      const caseIds = summary.caseIds?.length ? summary.caseIds : row.case_id ? [row.case_id] : []
      if (!caseIds.length) {
        toast.warning('该任务未关联用例，无法重新执行')
        return
      }
      setRerunningId(row.id)
      try {
        const res = await UiAutoJobAPI.executeJob({
          project_id: scope.projectId,
          name: `${row.name}（重跑）`,
          case_ids: caseIds.map(Number),
          target: (summary.target as 'cloud' | 'local') || 'cloud',
          browsers: [1],
          browser_run_mode: 2,
        })
        const job = (res as { id?: number; data?: { id?: number } })?.data ?? (res as { id?: number })
        toast.success('已创建重新执行任务')
        setTab('running')
        if (job?.id) {
          void navigate(`/uitest/execution?jobId=${job.id}`)
        } else {
          void load()
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '重新执行失败')
      } finally {
        setRerunningId(null)
      }
    },
    [load, navigate, scope.projectId],
  )

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    void loadStats()
  }, [loadStats])

  useEffect(() => {
    if (tab !== 'running' || !rows.length) return undefined
    const timer = window.setInterval(() => void load(), 5000)
    return () => window.clearInterval(timer)
  }, [load, rows.length, tab])

  useEffect(() => {
    const raw = searchParams.get('jobId')
    const jobId = raw ? Number(raw) : NaN
    if (!raw || Number.isNaN(jobId)) return
    setDetailJobId(jobId)
    setDetailOpen(true)
    setTab('running')
  }, [searchParams])

  useEffect(() => {
    setPage((prev) => ({ ...prev, current: 1 }))
  }, [tab, keyword, statusFilter, dateRange.startDate, dateRange.endDate, scope.projectId])

  const runningColumns = useMemo<DataColumn<JobRow>[]>(
    () => [
      { title: '任务名称', dataIndex: 'name', ellipsis: true, width: 220 },
      { title: '用例 ID', dataIndex: 'case_id', width: 88, render: (v?: number | null) => v ?? '—' },
      {
        title: '状态',
        dataIndex: 'job_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>
            {uiJobStatusLabel(v)}
          </Tag>
        ),
      },
      {
        title: '环境',
        width: 220,
        ellipsis: true,
        render: (_: unknown, row) => formatJobEnvironment(row),
      },
      { title: '实例', dataIndex: 'agent_id', width: 88, render: (v?: number | null) => v ?? '—' },
      { title: '开始时间', dataIndex: 'created_time', width: 168 },
      {
        ...buildOpColumn(88),
        render: (_: unknown, row) =>
          buildRowActions(row, [{ key: 'runtime', label: '详情', onClick: () => openDetail(row.id) }]),
      },
    ],
    [openDetail],
  )

  const moveJobToRecycle = (row: JobRow) => {
    confirm({
      title: '移入回收站',
      content: `确定将「${row.name}」移入回收站？`,
      onOk: async () => {
        await UiAutoJobAPI.deleteJob([row.id])
        toast.success('已移入回收站')
        setRows((prev) => prev.filter((item) => item.id !== row.id))
        await load()
        await loadStats()
      },
    })
  }

  const restoreJobFromRecycle = async (row: JobRow) => {
    try {
      await UiAutoJobAPI.restoreJob(row.id)
      toast.success('已恢复')
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '恢复失败')
    }
  }

  const purgeJobFromRecycle = (row: JobRow) => {
    confirm({
      title: '彻底删除',
      content: `确定彻底删除「${row.name}」？删除后无法恢复。`,
      onOk: async () => {
        await UiAutoJobAPI.deleteJob([row.id], true)
        toast.success('已彻底删除')
        await load()
      },
    })
  }

  const historyColumns = useMemo<DataColumn<JobRow>[]>(
    () => [
      { title: '执行时间', dataIndex: 'created_time', width: 168 },
      { title: '任务名称', dataIndex: 'name', ellipsis: true, width: 220 },
      {
        title: '环境',
        width: 220,
        ellipsis: true,
        render: (_: unknown, row) => formatJobEnvironment(row),
      },
      {
        title: '执行结果',
        dataIndex: 'job_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={executionResultTone(v)}>
            {executionResultLabel(v)}
          </Tag>
        ),
      },
      {
        title: '用例数',
        width: 88,
        render: (_: unknown, row) => {
          const count = jobCaseCount(row)
          return count > 0 ? count : '—'
        },
      },
      {
        title: '通过率',
        width: 96,
        render: (_: unknown, row) => {
          const rate = jobPassRate(row)
          if (rate == null) return '—'
          return (
            <Tag size="sm" bordered colors={passRateTone(rate)}>
              {rate}%
            </Tag>
          )
        },
      },
      {
        title: '执行人',
        width: 100,
        ellipsis: true,
        render: (_: unknown, row) => jobExecutorName(row),
      },
      {
        ...buildOpColumn(260),
        render: (_: unknown, row) =>
          buildRowActions(
            row,
            [
              {
                key: 'report',
                label: '查看报告',
                onClick: () => void viewReport(row),
              },
              {
                key: 'runtime',
                label: '详情',
                onClick: () => openDetail(row.id),
              },
              {
                key: 'rerun',
                label: rerunningId === row.id ? '执行中…' : '重新执行',
                disabled: rerunningId === row.id,
                onClick: () => void rerunJob(row),
              },
              {
                key: 'delete',
                label: '删除',
                onClick: () => moveJobToRecycle(row),
              },
            ],
            'text',
          ),
      },
    ],
    [openDetail, rerunJob, rerunningId, viewReport],
  )

  const recycleColumns = useMemo<DataColumn<JobRow>[]>(
    () => [
      { title: '删除时间', dataIndex: 'updated_time', width: 168 },
      { title: '任务名称', dataIndex: 'name', ellipsis: true, width: 220 },
      {
        title: '执行结果',
        dataIndex: 'job_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={executionResultTone(v)}>
            {executionResultLabel(v)}
          </Tag>
        ),
      },
      {
        ...buildOpColumn(200),
        render: (_: unknown, row) =>
          buildRowActions(
            row,
            [
              { key: 'resume', label: '恢复', onClick: () => void restoreJobFromRecycle(row) },
              { key: 'purge', label: '彻底删除', onClick: () => purgeJobFromRecycle(row) },
            ],
            'text',
          ),
      },
    ],
    [],
  )

  const applyFilters = () => {
    setKeyword(keywordDraft.trim())
  }

  const resetFilters = () => {
    setStatusFilter(ALL_STATUS)
    setDateRange(EMPTY_DATE_RANGE)
    setKeyword('')
    setKeywordDraft('')
  }

  return (
    <UiAutomationPageShell
      scope={scope}
      hint="查看正在执行的任务与历史执行记录，支持步骤截图、日志与录屏回放。"
      onRefresh={() => {
        void loadStats()
        void load()
      }}
    >
      <div className="ui-exec-center">
        <div className="ui-exec-center__tabs">
          <button
            type="button"
            className={`ui-exec-center__tab ${tab === 'running' ? 'is-active' : ''}`}
            onClick={() => setTab('running')}
          >
            正在执行
          </button>
          <button
            type="button"
            className={`ui-exec-center__tab ${tab === 'history' ? 'is-active' : ''}`}
            onClick={() => setTab('history')}
          >
            执行历史
          </button>
          <button
            type="button"
            className={`ui-exec-center__tab ${tab === 'recycle' ? 'is-active' : ''}`}
            onClick={() => setTab('recycle')}
          >
            回收站
          </button>
        </div>

        {tab === 'history' ? (
          <>
            <div className="ui-exec-center__head">
              <h2 className="ui-exec-center__title">历史执行记录</h2>
              <div className="ui-exec-center__toolbar">
                <div className="ui-exec-center__search">
                  <IconSearch size={16} className="ui-exec-center__search-icon" />
                  <Input
                    value={keywordDraft}
                    onChange={(e) => setKeywordDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') applyFilters()
                    }}
                    placeholder="请输入任务名称/关键字"
                    className="ui-exec-center__search-input"
                  />
                </div>
                <DateRangePicker
                  value={dateRange}
                  onChange={setDateRange}
                  className="ui-exec-center__date-range"
                  placeholder="开始日期 → 结束日期"
                />
                <Select
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                  items={HISTORY_STATUSES}
                  className="ui-exec-center__status"
                />
                <ToolbarButton action="create" onClick={applyFilters}>
                  搜索
                </ToolbarButton>
                <ToolbarButton action="reset" onClick={resetFilters}>
                  重置
                </ToolbarButton>
              </div>
            </div>

            <div className={`ui-exec-center__stats${statsLoading ? ' is-loading' : ''}`}>
              <StatCard
                tone="blue"
                icon={<IconCalendarEvent size={20} stroke={1.6} />}
                label="总执行次数"
                value={String(stats.total)}
                trend={stats.trends.total}
              />
              <StatCard
                tone="green"
                icon={<IconCircleCheck size={20} stroke={1.6} />}
                label="通过次数"
                value={String(stats.passed)}
                trend={stats.trends.passed}
              />
              <StatCard
                tone="red"
                icon={<IconCircleX size={20} stroke={1.6} />}
                label="失败次数"
                value={String(stats.failed)}
                trend={stats.trends.failed}
              />
              <StatCard
                tone="purple"
                icon={<IconChartLine size={20} stroke={1.6} />}
                label="通过率"
                value={`${stats.passRate}%`}
                trend={stats.trends.passRate}
              />
            </div>
          </>
        ) : tab === 'recycle' ? (
          <div className="ui-exec-center__head">
            <h2 className="ui-exec-center__title">回收站</h2>
            <p className="ui-exec-center__subtitle">已删除的执行记录保留在回收站，可恢复或彻底删除。</p>
          </div>
        ) : (
          <div className="ui-exec-center__head">
            <h2 className="ui-exec-center__title">正在执行</h2>
            <p className="ui-exec-center__subtitle">实时刷新运行中的任务，可查看步骤详情与终止执行。</p>
          </div>
        )}

        <AppTableCard className="ui-exec-center__table-card">
          <AppTable
            rowKey="id"
            loading={loading}
            columns={
              tab === 'running' ? runningColumns : tab === 'recycle' ? recycleColumns : historyColumns
            }
            dataSource={rows}
            scroll={{ x: tab === 'running' ? 980 : tab === 'recycle' ? 720 : 1280 }}
            pagination={
              tab === 'history'
                ? {
                    current: page.current,
                    pageSize: page.pageSize,
                    total: statusFilter === ALL_STATUS ? stats.total || total : total,
                  }
                : tab === 'recycle'
                  ? {
                      current: page.current,
                      pageSize: page.pageSize,
                      total,
                    }
                  : false
            }
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            onPageChange={({ current, pageSize }) => setPage({ current, pageSize })}
          />
        </AppTableCard>
      </div>

      <ExecutionDetailDialog
        open={detailOpen}
        jobId={detailJobId}
        onOpenChange={closeDetail}
        onTerminated={() => {
          void loadStats()
          void load()
        }}
      />

      <Dialog hideFooter open={reportOpen} onOpenChange={setReportOpen} title="任务报告" size="lg">
        <div className="module-dialog-body">
          <JsonCodeEditor readOnly minHeight={360} value={reportText} />
          <div className="flex justify-end">
            <DialogClose asChild>
              <ToolbarButton action="cancel">
                关闭
              </ToolbarButton>
            </DialogClose>
          </div>
        </div>
      </Dialog>
    </UiAutomationPageShell>
  )
}
