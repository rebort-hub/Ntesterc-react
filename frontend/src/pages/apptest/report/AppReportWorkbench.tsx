import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AppExecutionStepResult } from '@/api/apptest/types'
import { AppTable, type DataColumn } from '@/components/core/tables'
import Tag from '@ntestercui/Tag'
import {
  IconCircleCheck,
  IconCircleX,
  IconFileText,
  IconTrash,
} from '@tabler/icons-react'
import { AppAutoReportAPI } from '@/api/apptest'
import { APP_AUTOMATION_LIST_PAGE_SIZE } from '@/api/apptest/constants'
import type { AppAutoReport, AppReportDashboard } from '@/api/apptest/types'
import { IconRefresh } from '@tabler/icons-react'
import CodeEditor from '@/components/core/editors/CodeEditor'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import StudioEmptyTip from '@/pages/apitest/center/components/studio/StudioEmptyTip'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import {
  formatExecutionStepDetail,
  formatExecutionStepStatus,
  formatExecutionStepTitle,
} from '../utils/stepDisplay'
import {
  appReportStatusLabel,
  appReportTypeLabel,
  appRunStatusLabel,
  runStatusTone,
  unwrapData,
  unwrapPageItems,
} from '../utils'
import {
  buildStepStats,
  parseReportSummary,
  reportStatusHeadline,
  type AppReportDetailTab,
} from './reportUtils'

const ALL_STATUS = '__all__'

const DETAIL_TABS: Array<{ key: AppReportDetailTab; label: string }> = [
  { key: 'overview', label: '概览' },
  { key: 'steps', label: '步骤' },
  { key: 'logs', label: '日志' },
]

interface AppReportWorkbenchProps {
  projectId?: number
  reloadToken?: number
  initialReportId?: number | null
  initialExecutionId?: number | null
  onConsumedInitialReportId?: () => void
}

export function AppReportWorkbench({
  projectId,
  reloadToken = 0,
  initialReportId,
  initialExecutionId,
  onConsumedInitialReportId,
}: AppReportWorkbenchProps) {
  const [loading, setLoading] = useState(false)
  const [dashboard, setDashboard] = useState<AppReportDashboard | null>(null)
  const [rows, setRows] = useState<AppAutoReport[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [statusFilter, setStatusFilter] = useState(ALL_STATUS)
  const [keyword, setKeyword] = useState('')
  const [detailTab, setDetailTab] = useState<AppReportDetailTab>('overview')

  const selectedReport = useMemo(
    () => rows.find((row) => row.id === selectedId) ?? null,
    [rows, selectedId],
  )

  const summary = useMemo(
    () => parseReportSummary(selectedReport?.summary_json),
    [selectedReport?.summary_json],
  )

  const steps = summary?.steps ?? []
  const stepStats = useMemo(() => buildStepStats(steps), [steps])

  type StepRow = AppExecutionStepResult & { stepNo: number; rowIndex: number }

  const stepTableRows = useMemo<StepRow[]>(
    () =>
      steps.map((step, idx) => ({
        ...step,
        stepNo: (step.index ?? idx) + 1,
        rowIndex: idx,
      })),
    [steps],
  )

  const stepColumns = useMemo<DataColumn<StepRow>[]>(
    () => [
      { title: '#', dataIndex: 'stepNo', width: 56 },
      {
        title: '步骤',
        ellipsis: true,
        render: (_: unknown, row) => formatExecutionStepTitle(row),
      },
      {
        title: '说明',
        ellipsis: true,
        render: (_: unknown, row) => formatExecutionStepDetail(row),
      },
      {
        title: '结果',
        width: 96,
        render: (_: unknown, row) => {
          const status = formatExecutionStepStatus(
            row,
            selectedReport?.report_status,
            row.rowIndex === steps.length - 1,
          )
          const tone = row.ok === false ? 'danger' : 'secondary'
          return (
            <Tag size="sm" bordered colors={tone}>
              {status}
            </Tag>
          )
        },
      },
    ],
    [selectedReport?.report_status, steps.length],
  )

  const loadDashboard = useCallback(async () => {
    if (!projectId) {
      setDashboard(null)
      return
    }
    try {
      const res = await AppAutoReportAPI.dashboard(projectId)
      setDashboard(unwrapData<AppReportDashboard>(res))
    } catch {
      setDashboard(null)
    }
  }, [projectId])

  const load = useCallback(async () => {
    if (!projectId) {
      setRows([])
      return
    }
    setLoading(true)
    try {
      const res = await AppAutoReportAPI.listReport({
        project_id: projectId,
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
      })
      const items = unwrapPageItems<AppAutoReport>(res)
      setRows(items)
      if (!selectedId && items.length) setSelectedId(items[0].id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载报告失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [projectId, selectedId])

  useEffect(() => {
    void loadDashboard()
    void load()
  }, [load, loadDashboard, reloadToken])

  useEffect(() => {
    if (!rows.length) return
    if (initialReportId) {
      const row = rows.find((r) => r.id === initialReportId)
      if (row) {
        setSelectedId(row.id)
        setDetailTab('overview')
        onConsumedInitialReportId?.()
      }
      return
    }
    if (initialExecutionId) {
      const row = rows.find((r) => r.execution_id === initialExecutionId)
      if (row) {
        setSelectedId(row.id)
        setDetailTab('steps')
        onConsumedInitialReportId?.()
      }
    }
  }, [initialExecutionId, initialReportId, onConsumedInitialReportId, rows])

  const filteredRows = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return rows.filter((row) => {
      if (statusFilter !== ALL_STATUS && row.report_status !== statusFilter) return false
      if (!kw) return true
      return row.title.toLowerCase().includes(kw) || String(row.id).includes(kw)
    })
  }, [keyword, rows, statusFilter])

  const logText = useMemo(() => {
    if (!summary) return ''
    const lines: string[] = []
    if (summary.message) lines.push(`[错误] ${summary.message}`)
    steps.forEach((step, idx) => {
      const ok = step.ok !== false
      const status = formatExecutionStepStatus(step, selectedReport?.report_status, idx === steps.length - 1)
      lines.push(
        `[${ok ? '通过' : '失败'}] #${(step.index ?? idx) + 1} ${formatExecutionStepTitle(step)} — ${formatExecutionStepDetail(step)}（${status}）`,
      )
    })
    return lines.join('\n')
  }, [selectedReport?.report_status, steps, summary])

  const deleteReport = (row: AppAutoReport) => {
    confirm({
      title: '删除报告',
      content: `确定删除「${row.title}」？`,
      onOk: async () => {
        await AppAutoReportAPI.deleteReport([row.id])
        toast.success('已删除')
        if (selectedId === row.id) setSelectedId(null)
        await Promise.all([load(), loadDashboard()])
      },
    })
  }

  const platformSummary = useMemo(() => {
    const entries = Object.entries(dashboard?.by_platform ?? {})
    if (!entries.length) return '—'
    return entries.map(([k, v]) => `${k}: ${v}`).join(' · ')
  }, [dashboard?.by_platform])

  return (
    <div className="app-report-page">
      <div className="app-report-page__stats">
        <div className="app-report-page__stat">
          <IconFileText size={20} />
          <div>
            <span>总执行</span>
            <strong>{dashboard?.total_executions ?? 0}</strong>
          </div>
        </div>
        <div className="app-report-page__stat app-report-page__stat--pass">
          <IconCircleCheck size={20} />
          <div>
            <span>通过</span>
            <strong>{dashboard?.passed_executions ?? 0}</strong>
          </div>
        </div>
        <div className="app-report-page__stat app-report-page__stat--fail">
          <IconCircleX size={20} />
          <div>
            <span>失败</span>
            <strong>{dashboard?.failed_executions ?? 0}</strong>
          </div>
        </div>
        <div className="app-report-page__stat">
          <IconFileText size={20} />
          <div>
            <span>通过率 / 报告数</span>
            <strong>{dashboard?.pass_rate ?? 0}% · {dashboard?.total_reports ?? 0}</strong>
          </div>
        </div>
      </div>

      <div className="app-report-workbench content-card">
        <aside className="app-report-aside">
          <div className="app-report-aside__head">
            <span className="app-report-aside__title">测试报告</span>
            <button type="button" className="app-report-text-btn" onClick={() => void load()}>
              <IconRefresh size={14} />
              刷新
            </button>
          </div>
          <div className="app-report-aside__filters">
            <Input
              size="sm"
              placeholder="搜索报告标题"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
            <Select
              size="sm"
              value={statusFilter}
              onValueChange={setStatusFilter}
              items={[
                { id: ALL_STATUS, label: '全部状态', value: ALL_STATUS },
                { id: 'passed', label: '通过', value: 'passed' },
                { id: 'failed', label: '失败', value: 'failed' },
                { id: 'draft', label: '草稿', value: 'draft' },
              ]}
            />
          </div>
          <div className="app-report-aside__scroll">
            {loading && !filteredRows.length ? (
              <p className="app-report-aside__hint">加载中…</p>
            ) : !filteredRows.length ? (
              <p className="app-report-aside__hint">暂无测试报告</p>
            ) : (
              filteredRows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={`app-report-list-item${selectedId === row.id ? ' is-selected' : ''}`}
                  onClick={() => {
                    setSelectedId(row.id)
                    setDetailTab('overview')
                  }}
                >
                  <div className="app-report-list-item__main">
                    <span className="app-report-list-item__title">{row.title}</span>
                    <span className="app-report-list-item__time">
                      {appReportTypeLabel(row.report_type)} · 执行 #{row.execution_id ?? '—'}
                    </span>
                  </div>
                  <Tag size="sm" bordered colors={runStatusTone(row.report_status)}>
                    {appReportStatusLabel(row.report_status)}
                  </Tag>
                </button>
              ))
            )}
          </div>
          <div className="app-report-aside__foot">平台分布：{platformSummary}</div>
        </aside>

        <section className={`app-report-detail${!selectedReport ? ' is-empty' : ''}`}>
          {!selectedReport ? (
            <StudioEmptyTip>选择左侧报告查看详情</StudioEmptyTip>
          ) : (
            <>
              <header className="app-report-hero">
                <div className="app-report-hero__main">
                  <div className="app-report-hero__status">
                    <span className={`app-report-hero__icon is-${selectedReport.report_status}`}>
                      {selectedReport.report_status === 'passed' ? (
                        <IconCircleCheck size={28} />
                      ) : (
                        <IconCircleX size={28} />
                      )}
                    </span>
                    <div>
                      <h2 className="app-report-hero__title">{selectedReport.title}</h2>
                      <p className="app-report-hero__summary">
                        {reportStatusHeadline(selectedReport.report_status)} ·{' '}
                        {appReportTypeLabel(selectedReport.report_type)} · 执行 #{selectedReport.execution_id ?? '—'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="app-report-link-btn"
                    onClick={() => deleteReport(selectedReport)}
                  >
                    <IconTrash size={16} />
                    删除
                  </button>
                </div>
                <div className="app-report-hero__grid">
                  <div><span>步骤总数</span><strong>{stepStats.total}</strong></div>
                  <div><span>通过</span><strong>{stepStats.passed}</strong></div>
                  <div><span>失败</span><strong>{stepStats.failed}</strong></div>
                  <div><span>通过率</span><strong>{stepStats.passRate}%</strong></div>
                </div>
              </header>

              <div className="app-report-sub-tabs">
                {DETAIL_TABS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`app-report-sub-tab${detailTab === item.key ? ' active' : ''}`}
                    onClick={() => setDetailTab(item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="app-report-detail__scroll">
                {detailTab === 'overview' ? (
                  <div className="app-report-panel">
                    <p className="app-report-panel__lead">
                      本报告关联执行记录 #{selectedReport.execution_id ?? '—'}，共 {stepStats.total} 个步骤，
                      通过率 {stepStats.passRate}%。
                    </p>
                    {dashboard?.recent_executions?.length ? (
                      <div className="app-report-recent">
                        <h4>最近执行</h4>
                        <ul>
                          {dashboard.recent_executions.slice(0, 5).map((item) => (
                            <li key={item.id}>
                              <span className="app-report-recent__name">{item.name}</span>
                              <Tag size="sm" bordered colors={runStatusTone(item.run_status)}>
                                {appRunStatusLabel(item.run_status)}
                              </Tag>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {detailTab === 'steps' ? (
                  <div className="app-report-panel app-report-panel--table">
                    {!stepTableRows.length ? (
                      <p className="app-report-aside__hint">暂无步骤数据</p>
                    ) : (
                      <AppTable
                        rowKey="rowIndex"
                        columns={stepColumns}
                        dataSource={stepTableRows}
                        pagination={false}
                        scroll={{ x: 720 }}
                      />
                    )}
                  </div>
                ) : null}

                {detailTab === 'logs' ? (
                  <div className="app-report-panel">
                    <CodeEditor
                      readOnly
                      language="plaintext"
                      minHeight={360}
                      value={logText || '暂无日志'}
                    />
                  </div>
                ) : null}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
