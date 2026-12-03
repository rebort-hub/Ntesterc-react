import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  IconBrowser,
  IconCircleCheck,
  IconCircleX,
  IconClock,
  IconDeviceDesktop,
  IconFileText,
  IconPhoto,
  IconTrash,
  IconUser,
} from '@tabler/icons-react'
import { echarts, type EChartsType } from '@/lib/echarts'
import { UiAutoJobAPI, UiAutoReportAPI } from '@/api/uitest'
import { UI_AUTOMATION_LIST_PAGE_SIZE } from '@/api/uitest/constants'
import type { UiAutoReport, UiJobRuntime, UiReportSummary } from '@/api/uitest/types'
import { ToolbarButton } from '@/components/core/toolbar'
import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import Tag from '@ntestercui/Tag'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import resolveResourceUrl from '@/utils/core/resourceUrl'
import StudioEmptyTip from '@/pages/apitest/center/components/studio/StudioEmptyTip'
import {
  runStatusTone,
  uiReportStatusLabel,
  unwrapData,
  unwrapPageItems,
} from '../utils'
import {
  buildCaseRows,
  buildStepStats,
  formatReportDateTime,
  formatReportDuration,
  parseJsonRecord,
  reportStatusHeadline,
  resolveEnvironmentLabel,
  resolveExecutorLabel,
  type UiReportCaseRow,
  type UiReportDetailTab,
} from './reportUtils'

const ALL_STATUS = '__all__'

const DETAIL_TABS: Array<{ key: UiReportDetailTab; label: string }> = [
  { key: 'overview', label: '概览' },
  { key: 'cases', label: '用例详情' },
  { key: 'logs', label: '日志' },
  { key: 'attachments', label: '附件' },
]

interface UiReportWorkbenchProps {
  projectId?: number
  reloadToken?: number
  onRefresh?: () => void
}

export function UiReportWorkbench({ projectId, reloadToken = 0, onRefresh }: UiReportWorkbenchProps) {
  const [loading, setLoading] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [rows, setRows] = useState<UiAutoReport[]>([])
  const [summary, setSummary] = useState<UiReportSummary | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [statusFilter, setStatusFilter] = useState(ALL_STATUS)
  const [keyword, setKeyword] = useState('')
  const [detailTab, setDetailTab] = useState<UiReportDetailTab>('overview')
  const [runtime, setRuntime] = useState<UiJobRuntime | null>(null)

  const resultPieRef = useRef<HTMLDivElement | null>(null)
  const trendRef = useRef<HTMLDivElement | null>(null)
  const chartsRef = useRef<EChartsType[]>([])
  const selectedIdRef = useRef<number | null>(null)

  const selectedReport = useMemo(
    () => rows.find((row) => row.id === selectedId) ?? null,
    [rows, selectedId],
  )

  const dispatch = useMemo(
    () => parseJsonRecord(runtime?.job?.dispatch_json),
    [runtime?.job?.dispatch_json],
  )

  const summaryPayload = useMemo(
    () => parseJsonRecord(selectedReport?.description),
    [selectedReport?.description],
  )

  const steps = runtime?.steps ?? []
  const stepStats = useMemo(() => buildStepStats(steps), [steps])
  const caseRows = useMemo(
    () => buildCaseRows(steps, selectedReport?.title?.split(' - ')[0] || 'UI 自动化'),
    [selectedReport?.title, steps],
  )

  const displayStats = useMemo(() => {
    if (steps.length) return stepStats
    const passed = selectedReport?.report_status === 'passed' ? 1 : 0
    const failed = selectedReport?.report_status === 'failed' ? 1 : 0
    const total = passed + failed || 1
    return {
      total,
      passed,
      failed,
      skipped: 0,
      passRate: total ? Math.round((passed / total) * 1000) / 10 : 0,
    }
  }, [selectedReport?.report_status, stepStats, steps.length])

  const attachments = useMemo(() => {
    const items: Array<{ key: string; label: string; url?: string; type: 'image' | 'video' | 'trace' }> = []
    for (const step of steps) {
      if (step.beforeImg) {
        items.push({ key: `before-${step.index}`, label: `${step.stepName} · 执行前`, url: step.beforeImg, type: 'image' })
      }
      if (step.afterImg) {
        items.push({ key: `after-${step.index}`, label: `${step.stepName} · 执行后`, url: step.afterImg, type: 'image' })
      }
      if (step.video) {
        items.push({ key: `video-${step.index}`, label: `${step.stepName} · 录屏`, url: step.video, type: 'video' })
      }
      if (step.trace) {
        items.push({ key: `trace-${step.index}`, label: `${step.stepName} · Trace`, url: step.trace, type: 'trace' })
      }
    }
    for (const video of runtime?.videos ?? []) {
      items.push({
        key: `runtime-video-${video.url}`,
        label: video.stepName ? `${video.stepName} · 浏览器 ${video.browser ?? ''}` : '执行录屏',
        url: video.url,
        type: 'video',
      })
    }
    if (runtime?.traceUrl) {
      items.push({ key: 'trace-main', label: 'Playwright Trace', url: runtime.traceUrl, type: 'trace' })
    }
    return items
  }, [runtime?.traceUrl, runtime?.videos, steps])

  const logLines = useMemo(() => {
    const runtimeLogs = (runtime as UiJobRuntime & { runtimeLogs?: Array<{ time?: string; message?: string }> })?.logs ?? []
    if (runtimeLogs.length) {
      return runtimeLogs.map((line) => `[${line.time || '—'}] ${line.message || ''}`.trim())
    }
    return steps.flatMap((step) => {
      if (!step.log) return []
      return step.log.split('\n').filter(Boolean).map((line) => `[${step.stepName}] ${line}`)
    })
  }, [runtime, steps])

  const disposeCharts = useCallback(() => {
    chartsRef.current.forEach((chart) => chart.dispose())
    chartsRef.current = []
  }, [])

  const initCharts = useCallback(() => {
    disposeCharts()
    if (detailTab !== 'overview') return

    if (resultPieRef.current && displayStats.total > 0) {
      const chart = echarts.init(resultPieRef.current)
      chart.setOption({
        tooltip: { trigger: 'item' },
        legend: { bottom: 0, icon: 'circle', itemWidth: 8, itemHeight: 8 },
        series: [
          {
            type: 'pie',
            radius: ['52%', '72%'],
            center: ['50%', '44%'],
            label: {
              show: true,
              position: 'center',
              formatter: `{a|${displayStats.passRate}%}\n{b|通过率}`,
              rich: {
                a: { fontSize: 22, fontWeight: 700, color: 'inherit', lineHeight: 28 },
                b: { fontSize: 12, color: 'inherit', lineHeight: 18 },
              },
            },
            data: [
              { name: '通过', value: displayStats.passed, itemStyle: { color: '#10b981' } },
              { name: '失败', value: displayStats.failed, itemStyle: { color: '#ef4444' } },
              { name: '跳过', value: displayStats.skipped, itemStyle: { color: '#94a3b8' } },
            ].filter((item) => item.value > 0),
          },
        ],
      })
      chartsRef.current.push(chart)
    }

    if (trendRef.current) {
      const trend = summary?.trendDaily
      const dates = trend?.dates?.length ? trend.dates : ['—']
      const passedSeries = trend?.passed?.length ? trend.passed : [displayStats.passed]
      const failedSeries = trend?.failed?.length ? trend.failed : [displayStats.failed]
      const chart = echarts.init(trendRef.current)
      chart.setOption({
        tooltip: { trigger: 'axis' },
        legend: { data: ['通过', '失败'], bottom: 0, icon: 'circle', itemWidth: 8, itemHeight: 8 },
        grid: { left: 36, right: 12, top: 24, bottom: 42 },
        xAxis: { type: 'category', data: dates, boundaryGap: false },
        yAxis: { type: 'value', minInterval: 1 },
        series: [
          {
            name: '通过',
            type: 'line',
            smooth: true,
            data: passedSeries,
            itemStyle: { color: '#10b981' },
            areaStyle: { color: 'rgba(16, 185, 129, 0.08)' },
          },
          {
            name: '失败',
            type: 'line',
            smooth: true,
            data: failedSeries,
            itemStyle: { color: '#ef4444' },
            areaStyle: { color: 'rgba(239, 68, 68, 0.08)' },
          },
        ],
      })
      chartsRef.current.push(chart)
    }
  }, [detailTab, disposeCharts, displayStats, summary?.trendDaily])

  const loadSummary = useCallback(async () => {
    if (!projectId) {
      setSummary(null)
      return
    }
    try {
      const data = await UiAutoReportAPI.reportSummary({
        projectId,
        reportStatus: statusFilter === ALL_STATUS ? undefined : statusFilter,
        title: keyword.trim() || undefined,
      })
      setSummary(data as UiReportSummary)
    } catch {
      setSummary(null)
    }
  }, [keyword, projectId, statusFilter])

  const loadRuntime = useCallback(async (jobId?: number | null) => {
    if (!jobId) {
      setRuntime(null)
      return
    }
    setDetailLoading(true)
    try {
      const res = await UiAutoJobAPI.jobRuntime(jobId)
      setRuntime(unwrapData<UiJobRuntime>(res) ?? (res as UiJobRuntime))
    } catch {
      setRuntime(null)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const loadReports = useCallback(async () => {
    if (!projectId) {
      setRows([])
      setSelectedId(null)
      setRuntime(null)
      return
    }
    setLoading(true)
    try {
      const res = await UiAutoReportAPI.listReport({
        project_id: projectId,
        page_no: 1,
        page_size: UI_AUTOMATION_LIST_PAGE_SIZE,
        report_status: statusFilter === ALL_STATUS ? undefined : statusFilter,
        title: keyword.trim() || undefined,
      })
      const list = unwrapPageItems<UiAutoReport>(res)
      setRows(list)
      const prevId = selectedIdRef.current
      const keep = prevId && list.some((row) => row.id === prevId) ? prevId : list[0]?.id ?? null
      selectedIdRef.current = keep
      setSelectedId(keep)
      if (keep) {
        const row = list.find((item) => item.id === keep)
        await loadRuntime(row?.job_id)
      } else {
        setRuntime(null)
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载报告失败')
      setRows([])
      setSelectedId(null)
      setRuntime(null)
    } finally {
      setLoading(false)
    }
  }, [keyword, loadRuntime, projectId, statusFilter])

  useEffect(() => {
    selectedIdRef.current = selectedId
  }, [selectedId])

  useEffect(() => {
    void loadSummary()
    void loadReports()
  }, [loadReports, loadSummary, reloadToken])

  useEffect(() => {
    if (detailTab === 'overview') {
      window.setTimeout(() => initCharts(), 0)
    }
    return () => disposeCharts()
  }, [detailTab, disposeCharts, displayStats, initCharts, selectedId, summary])

  useEffect(() => {
    const onResize = () => chartsRef.current.forEach((chart) => chart.resize())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const handleSelect = async (row: UiAutoReport) => {
    selectedIdRef.current = row.id
    setSelectedId(row.id)
    setDetailTab('overview')
    await loadRuntime(row.job_id)
  }

  const handleDelete = (row: UiAutoReport) => {
    confirm({
      title: '删除报告',
      content: `确定删除「${row.title}」？`,
      onOk: async () => {
        await UiAutoReportAPI.deleteReport([row.id])
        toast.success('已删除')
        onRefresh?.()
        await loadSummary()
        await loadReports()
      },
    })
  }

  const caseColumns = useMemo<DataColumn<UiReportCaseRow>[]>(
    () => [
      { title: '序号', dataIndex: 'index', width: 72 },
      { title: '用例名称', dataIndex: 'name', ellipsis: true },
      { title: '所属模块', dataIndex: 'module', width: 140, ellipsis: true },
      {
        title: '执行结果',
        dataIndex: 'passed',
        width: 96,
        render: (passed: boolean) => (
          <Tag size="sm" bordered colors={passed ? 'secondary' : 'danger'}>
            {passed ? '通过' : '失败'}
          </Tag>
        ),
      },
      { title: '执行时长', dataIndex: 'duration', width: 96 },
      { title: '错误信息', dataIndex: 'error', ellipsis: true },
      {
        title: '操作',
        width: 96,
        render: (_: unknown, row: UiReportCaseRow) => (
          <button
            type="button"
            className="ui-report-link-btn"
            onClick={() => {
              setDetailTab('logs')
              if (row.step?.log) toast.info('已切换到日志页签')
            }}
          >
            查看日志
          </button>
        ),
      },
    ],
    [],
  )

  const durationSeconds = Number(summaryPayload.durationSeconds ?? summaryPayload.duration ?? 0) || null
  const environmentLabel = resolveEnvironmentLabel(runtime, dispatch)
  const executorLabel = resolveExecutorLabel(selectedReport, runtime)
  const StatusIcon = selectedReport?.report_status === 'failed' ? IconCircleX : IconCircleCheck

  return (
    <div className="ui-report-page">
      <div className="ui-report-workbench content-card">
        <aside className="ui-report-aside">
          <div className="ui-report-aside__head">
            <span className="ui-report-aside__title">报告列表</span>
          </div>
          <div className="ui-report-aside__filters">
            <Select
              value={statusFilter}
              onValueChange={setStatusFilter}
              items={[
                { id: ALL_STATUS, label: '全部状态', value: ALL_STATUS },
                { id: 'passed', label: '通过', value: 'passed' },
                { id: 'failed', label: '失败', value: 'failed' },
                { id: 'draft', label: '草稿', value: 'draft' },
              ]}
            />
            <Input
              placeholder="搜索报告标题"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>
          <div className="ui-report-aside__scroll">
            {loading ? (
              <p className="ui-report-aside__hint">加载中…</p>
            ) : rows.length ? (
              rows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={`ui-report-list-item${selectedId === row.id ? ' is-selected' : ''}`}
                  onClick={() => void handleSelect(row)}
                >
                  <div className="ui-report-list-item__main">
                    <span className="ui-report-list-item__title">{row.title}</span>
                    <span className="ui-report-list-item__time">{formatReportDateTime(row.created_time)}</span>
                  </div>
                  <Tag size="sm" bordered colors={runStatusTone(row.report_status)}>
                    {uiReportStatusLabel(row.report_status)}
                  </Tag>
                </button>
              ))
            ) : (
              <p className="ui-report-aside__hint">暂无测试报告</p>
            )}
          </div>
          {summary?.stats ? (
            <div className="ui-report-aside__foot">
              共 {summary.stats.total} 份 · 通过率 {summary.stats.passRate}%
            </div>
          ) : null}
        </aside>

        <section className={`ui-report-detail${!selectedReport ? ' is-empty' : ''}`}>
          {!selectedReport ? (
            <StudioEmptyTip>请选择报告查看详情</StudioEmptyTip>
          ) : detailLoading && !runtime ? (
            <div className="ui-report-detail__loading">加载报告详情…</div>
          ) : (
            <>
              <header className="ui-report-hero">
                <div className="ui-report-hero__main">
                  <div className="ui-report-hero__status">
                    <span className={`ui-report-hero__icon is-${selectedReport.report_status || 'draft'}`}>
                      <StatusIcon size={28} stroke={1.8} />
                    </span>
                    <div>
                      <h2 className="ui-report-hero__title">{reportStatusHeadline(selectedReport.report_status)}</h2>
                      <p className="ui-report-hero__summary">
                        本次测试共 <strong>{displayStats.total}</strong> 条用例，
                        <strong className="is-pass">{displayStats.passed}</strong> 条通过，
                        <strong className="is-fail">{displayStats.failed}</strong> 条失败，
                        通过率 <strong className="is-pass">{displayStats.passRate}%</strong>
                      </p>
                    </div>
                  </div>
                  <div className="ui-report-hero__actions">
                    <ToolbarButton
                      action="delete"
                      onClick={() => handleDelete(selectedReport)}
                    >
                      <IconTrash size={14} />
                      删除
                    </ToolbarButton>
                  </div>
                </div>
                <div className="ui-report-hero__meta">
                  <div className="ui-report-hero__meta-item">
                    <IconDeviceDesktop size={18} />
                    <div>
                      <span className="ui-report-hero__meta-label">执行环境</span>
                      <span>{environmentLabel}</span>
                    </div>
                  </div>
                  <div className="ui-report-hero__meta-item">
                    <IconClock size={18} />
                    <div>
                      <span className="ui-report-hero__meta-label">开始时间</span>
                      <span>{formatReportDateTime(selectedReport.created_time)}</span>
                    </div>
                  </div>
                  <div className="ui-report-hero__meta-item">
                    <IconBrowser size={18} />
                    <div>
                      <span className="ui-report-hero__meta-label">执行时长</span>
                      <span>{formatReportDuration(durationSeconds)}</span>
                    </div>
                  </div>
                  <div className="ui-report-hero__meta-item">
                    <IconUser size={18} />
                    <div>
                      <span className="ui-report-hero__meta-label">执行人</span>
                      <span>{executorLabel}</span>
                    </div>
                  </div>
                </div>
              </header>

              <div className="ui-report-sub-tabs">
                {DETAIL_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    className={`ui-report-sub-tab${detailTab === tab.key ? ' active' : ''}`}
                    onClick={() => setDetailTab(tab.key)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="ui-report-detail__scroll">
                {detailTab === 'overview' ? (
                  <div className="ui-report-overview">
                    <div className="ui-report-overview__grid">
                      <div className="ui-report-panel">
                        <h3 className="ui-report-panel__title">执行结果统计</h3>
                        <div className="ui-report-panel__body ui-report-panel__body--chart">
                          <div ref={resultPieRef} className="ui-report-chart" />
                          <ul className="ui-report-legend">
                            <li><span className="dot is-pass" />通过 <strong>{displayStats.passed}</strong> ({displayStats.passRate}%)</li>
                            <li><span className="dot is-fail" />失败 <strong>{displayStats.failed}</strong></li>
                            <li><span className="dot is-skip" />跳过 <strong>{displayStats.skipped}</strong></li>
                          </ul>
                        </div>
                      </div>
                      <div className="ui-report-panel">
                        <h3 className="ui-report-panel__title">用例执行趋势</h3>
                        <div className="ui-report-panel__body">
                          <div ref={trendRef} className="ui-report-chart ui-report-chart--wide" />
                        </div>
                      </div>
                      <div className="ui-report-panel">
                        <h3 className="ui-report-panel__title">环境信息</h3>
                        <div className="ui-report-panel__body">
                          <ul className="ui-report-env-list">
                            <li><IconDeviceDesktop size={16} /><span><b>执行模式</b>{String(dispatch.target || summaryPayload.target || '本地/云端')}</span></li>
                            <li><IconBrowser size={16} /><span><b>浏览器</b>{environmentLabel}</span></li>
                            <li><IconFileText size={16} /><span><b>任务</b>{selectedReport.title}</span></li>
                            <li><IconClock size={16} /><span><b>报告编号</b>#{selectedReport.id}</span></li>
                          </ul>
                        </div>
                      </div>
                    </div>

                    <div className="ui-report-panel ui-report-panel--table">
                      <h3 className="ui-report-panel__title">用例执行详情</h3>
                      <AppTable
                        rowKey="index"
                        columns={caseColumns}
                        dataSource={caseRows}
                        pagination={false}
                        scroll={{ x: 980 }}
                      />
                    </div>
                  </div>
                ) : null}

                {detailTab === 'cases' ? (
                  <div className="ui-report-panel ui-report-panel--table">
                    <h3 className="ui-report-panel__title">用例执行详情</h3>
                    <AppTable
                      rowKey="index"
                      columns={caseColumns}
                      dataSource={caseRows}
                      pagination={false}
                      scroll={{ x: 980 }}
                    />
                  </div>
                ) : null}

                {detailTab === 'logs' ? (
                  <div className="ui-report-panel">
                    <h3 className="ui-report-panel__title">执行日志</h3>
                    <JsonCodeEditor
                      readOnly
                      minHeight={420}
                      value={logLines.length ? logLines.join('\n') : '暂无日志'}
                    />
                  </div>
                ) : null}

                {detailTab === 'attachments' ? (
                  <div className="ui-report-panel">
                    <h3 className="ui-report-panel__title">附件与截图</h3>
                    {attachments.length ? (
                      <div className="ui-report-attachments">
                        {attachments.map((item) => {
                          const url = resolveResourceUrl(item.url)
                          return (
                            <div key={item.key} className="ui-report-attachment">
                              <div className="ui-report-attachment__head">
                                <IconPhoto size={16} />
                                <span>{item.label}</span>
                                {url ? (
                                  <a href={url} target="_blank" rel="noreferrer" className="ui-report-link-btn">
                                    打开
                                  </a>
                                ) : null}
                              </div>
                              {item.type === 'image' && url ? (
                                <img src={url} alt={item.label} className="ui-report-attachment__img" />
                              ) : (
                                <div className="ui-report-attachment__empty">{url ? item.url : '暂无文件'}</div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p className="ui-report-empty">暂无附件</p>
                    )}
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
