import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ApiAutoCenterAPI,
  ApiAutoDashboardAPI,
  ApiAutoRunLogAPI,
} from '@/api/apitest'
import { Link } from 'react-router-dom'
import { Button } from '@ntestercui/Button'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import {
  IconApi,
  IconDatabase,
  IconExternalLink,
  IconFolder,
  IconKey,
  IconList,
  IconRefresh,
  IconServer,
} from '@tabler/icons-react'
import type { ApiAutoCenterSummary, ApiAutoDashboardOverview } from '@/api/apitest/types'
import LineChart from '@/components/core/charts/LineChart'
import RingChart from '@/components/core/charts/RingChart'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { DASHBOARD_KPI_ITEMS } from '../constants'
import { useApiAutoProjectScope } from '../hooks/useApiAutoProjectScope'
import { RunLogDetailDialog } from '../center/components/RunLogDetailDialog'
import { unwrapArray } from '../utils'
import {
  executorLabel,
  formatDurationMs,
  formatIsoDateTime,
  runStatusLabel,
  runStatusToneForReport,
  runTypeLabel,
} from '../utils/runDisplay'
import '@/styles/modules/apitest/page.css'

interface RunLogRow {
  id: number
  target_name?: string
  run_type?: string
  run_status?: string
  duration_ms?: number
  created_time?: string
  error_message?: string
  executor?: string
  executor_name?: string
  created_by?: { name?: string; username?: string; nick_name?: string } | string | null
}

const KPI_ICONS = {
  folders: IconDatabase,
  requests: IconApi,
  test_cases: IconList,
  collections: IconFolder,
  environments: IconServer,
  auth_profiles: IconKey,
} as const

function sumTrend(trend: ApiAutoDashboardOverview['trend_7d'], field: 'passed' | 'failed' | 'total') {
  return (trend ?? []).reduce((sum, row) => sum + Number(row[field] || 0), 0)
}

function successRateDelta(trend: ApiAutoDashboardOverview['trend_7d']): number | null {
  const rows = trend ?? []
  if (rows.length < 2) return null
  const last = rows[rows.length - 1]
  const prev = rows[rows.length - 2]
  const rateLast = last.total > 0 ? (last.passed / last.total) * 100 : 0
  const ratePrev = prev.total > 0 ? (prev.passed / prev.total) * 100 : 0
  return Math.round((rateLast - ratePrev) * 100) / 100
}

function DashboardCharts({ overview }: { overview: ApiAutoDashboardOverview }) {
  const trend = overview.trend_7d ?? []
  const total7d = sumTrend(trend, 'total')
  const passed7d = sumTrend(trend, 'passed')
  const failed7d = sumTrend(trend, 'failed')
  const error7d = Math.max(0, total7d - passed7d - failed7d)
  const successRate = overview.run_stats.success_rate ?? 0
  const rateDelta = successRateDelta(trend)

  const rates = useMemo(
    () =>
      trend.map((row) =>
        row.total > 0 ? Math.round((row.passed / row.total) * 10000) / 100 : 0,
      ),
    [trend],
  )
  const dates = useMemo(() => trend.map((row) => row.date), [trend])

  return (
    <div className="api-dashboard-charts">
      <section className="api-dashboard-chart-card">
        <h3 className="api-dashboard-chart-card__title">执行概览</h3>
        <div className="api-dashboard-chart-body api-dashboard-chart-body--donut">
          {total7d > 0 ? (
            <RingChart
              className="api-dashboard-ring-chart"
              height="152px"
              data={[
                { name: '通过数', value: passed7d },
                { name: '失败数', value: failed7d },
                { name: '异常数', value: error7d },
              ]}
              colors={['#10b981', '#ef4444', '#f59e0b']}
              innerRadius="58%"
              outerRadius="72%"
              showLegend
              legendPosition="right"
              legendNameMaxLen={10}
              centerLabel="总执行次数"
              centerValue={total7d.toLocaleString('zh-CN')}
              centerSubLabel="最近 7 天"
              showTooltip
            />
          ) : (
            <div className="tab-hint tab-hint--padded">暂无执行数据</div>
          )}
        </div>
      </section>

      <section className="api-dashboard-chart-card">
        <h3 className="api-dashboard-chart-card__title">执行成功率</h3>
        <div className="api-dashboard-chart-body api-dashboard-chart-body--rate">
          <div className="api-dashboard-rate-head">
            <strong className="api-dashboard-rate-value">{successRate.toFixed(2)}%</strong>
            {rateDelta != null ? (
              <span
                className={`api-dashboard-rate-delta${rateDelta >= 0 ? ' is-up' : ' is-down'}`}
              >
                {rateDelta >= 0 ? '↑' : '↓'} {Math.abs(rateDelta).toFixed(2)}%
              </span>
            ) : null}
          </div>
          {trend.length > 0 ? (
            <LineChart
              className="api-dashboard-line-chart"
              height="120px"
              data={rates}
              xAxisData={dates}
              colors={['#10b981']}
              showAreaColor
              showLegend={false}
              symbol="circle"
              symbolSize={6}
              lineWidth={2}
            />
          ) : null}
        </div>
      </section>
    </div>
  )
}

export function useDashboardPage() {
  const scope = useApiAutoProjectScope()
  const [overview, setOverview] = useState<ApiAutoDashboardOverview | null>(null)
  const [centerSummary, setCenterSummary] = useState<ApiAutoCenterSummary | null>(null)
  const [recentRuns, setRecentRuns] = useState<RunLogRow[]>([])
  const [loading, setLoading] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [logDetail, setLogDetail] = useState<Record<string, unknown> | null>(null)

  const loadOverview = useCallback(async (pid: number) => {
    setLoading(true)
    try {
      const [data, runs, summary] = await Promise.all([
        ApiAutoDashboardAPI.overview(pid),
        ApiAutoRunLogAPI.listRunLog({ project_id: pid, limit: 10 }),
        ApiAutoCenterAPI.summary(pid),
      ])
      setOverview(data as ApiAutoDashboardOverview)
      setCenterSummary(summary as ApiAutoCenterSummary)
      setRecentRuns(unwrapArray<RunLogRow>(runs))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载看板数据失败')
      setOverview(null)
      setCenterSummary(null)
      setRecentRuns([])
    } finally {
      setLoading(false)
    }
  }, [])

  const openRunDetail = useCallback(async (id: number) => {
    setDetailOpen(true)
    setDetailLoading(true)
    setLogDetail(null)
    try {
      const detail = await ApiAutoRunLogAPI.detailRunLog(id)
      setLogDetail((detail as Record<string, unknown>) ?? null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载详情失败')
      setDetailOpen(false)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!scope.projectId) {
      setOverview(null)
      setCenterSummary(null)
      setRecentRuns([])
      return
    }
    void loadOverview(scope.projectId)
  }, [loadOverview, scope.projectId])

  const kpiCounts = useMemo(
    () => ({
      folders: centerSummary?.folder_total ?? 0,
      requests: overview?.counts.requests ?? 0,
      test_cases: overview?.counts.test_cases ?? 0,
      collections: overview?.counts.collections ?? 0,
      environments: overview?.counts.environments ?? 0,
      auth_profiles: overview?.counts.auth_profiles ?? 0,
    }),
    [centerSummary?.folder_total, overview?.counts],
  )

  const columns = useMemo<DataColumn<RunLogRow>[]>(
    () => [
      {
        title: '目标',
        dataIndex: 'target_name',
        ellipsis: true,
        render: (v: string, row) => {
          const isScene = row.run_type === 'collection'
          const parts = String(v || '—').split(/\s*\/\s*/)
          return (
            <div className="api-dashboard-target">
              <span
                className={`api-dashboard-target__icon${isScene ? ' is-scene' : ''}`}
                aria-hidden
              >
                {isScene ? <IconFolder size={14} /> : <IconApi size={14} />}
              </span>
              <div className="api-dashboard-target__text">
                <span className="api-dashboard-target__title">{parts[0] || '—'}</span>
                {parts[1] ? <span className="api-dashboard-target__sub">{parts[1]}</span> : null}
              </div>
            </div>
          )
        },
      },
      {
        title: '类型',
        dataIndex: 'run_type',
        width: 108,
        render: (v: string) => runTypeLabel(v),
      },
      {
        title: '结果',
        dataIndex: 'run_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusToneForReport(v)}>
            {runStatusLabel(v)}
          </Tag>
        ),
      },
      {
        title: '耗时',
        dataIndex: 'duration_ms',
        width: 96,
        render: (v: number) => formatDurationMs(v),
      },
      {
        title: '执行时间',
        dataIndex: 'created_time',
        width: 168,
        render: (v: string) => formatIsoDateTime(v),
      },
      {
        title: '执行人',
        width: 96,
        render: (_: unknown, row) => executorLabel(row),
      },
      {
        ...buildOpColumn(100),
        render: (_: unknown, row: RunLogRow) =>
          buildRowActions(row, [
            { key: 'detail', label: '查看详情', onClick: (r) => void openRunDetail(r.id) },
          ]),
      },
    ],
    [openRunDetail],
  )

  return {
    ...scope,
    overview,
    centerSummary,
    recentRuns,
    loading,
    kpiCounts,
    columns,
    detailOpen,
    detailLoading,
    logDetail,
    setDetailOpen,
    reload: () => {
      if (scope.projectId) void loadOverview(scope.projectId)
    },
  }
}

function ApiAutomationDashboardPage() {
  const page = useDashboardPage()
  const projectLabel =
    page.overview?.project_name ||
    page.projects.find((p) => p.id === page.projectId)?.name ||
    '—'

  return (
    <div className="api-auto-page api-dashboard-page">
      <div className="api-auto-page__toolbar api-dashboard-toolbar">
        <div className="api-auto-page__toolbar-left">
          <span className="api-dashboard-project-label">项目：{projectLabel}</span>
          <Select
            placeholder={page.loadingProjects ? '加载中…' : '切换项目'}
            value={page.projectId != null ? String(page.projectId) : undefined}
            onValueChange={(v) => page.setProjectId(Number(v))}
            items={page.projectItems}
            className="min-w-[180px]"
          />
          <Button
            size="sm"
            variant="bordered"
            colors="neutral"
            onClick={() => {
              void page.loadProjects()
              page.reload()
            }}
          >
            <IconRefresh size={16} />
            刷新
          </Button>
        </div>
        <Link
          to={
            page.projectId
              ? `/apitest/center?project_id=${page.projectId}`
              : '/apitest/center'
          }
          style={{
            pointerEvents: page.projectId ? 'auto' : 'none',
            opacity: page.projectId ? 1 : 0.5,
          }}
        >
          <Button size="sm" colors="primary" disabled={!page.projectId}>
            <IconExternalLink size={16} />
            进入接口中心
          </Button>
        </Link>
      </div>

      {page.loading && !page.overview ? (
        <ContentLoading />
      ) : !page.projectId ? (
        <div className="api-auto-page__panel">
          <div className="api-auto-page__empty">请先创建或选择接口自动化项目</div>
        </div>
      ) : (
        <>
          <div className="api-dashboard-kpi-row">
            {DASHBOARD_KPI_ITEMS.map((item) => {
              const Icon = KPI_ICONS[item.key]
              const value = page.kpiCounts[item.key]
              return (
                <div key={item.key} className={`api-dashboard-kpi api-dashboard-kpi--${item.color}`}>
                  <div className="api-dashboard-kpi__icon-wrap">
                    <Icon size={18} stroke={1.6} />
                  </div>
                  <div className="api-dashboard-kpi__body">
                    <span className="api-dashboard-kpi__label">{item.label}</span>
                    <strong className="api-dashboard-kpi__value">
                      {value.toLocaleString('zh-CN')}
                    </strong>
                    <span className="api-dashboard-kpi__delta">较昨日 —</span>
                  </div>
                </div>
              )
            })}
          </div>

          {page.overview ? <DashboardCharts overview={page.overview} /> : null}

          <section className="api-auto-page__panel api-dashboard-runs">
            <h3 className="api-auto-page__panel-title">最近执行</h3>
            <AppTable
              rowKey="id"
              loading={page.loading}
              columns={page.columns}
              dataSource={page.recentRuns}
              pagination={false}
              scroll={{ y: 220 }}
            />
            {page.projectId ? (
              <div className="api-dashboard-runs__more">
                <Link to={`/apitest/center?project_id=${page.projectId}&tab=runs`}>
                  查看更多执行记录 →
                </Link>
              </div>
            ) : null}
          </section>
        </>
      )}

      {page.projectId ? (
        <RunLogDetailDialog
          open={page.detailOpen}
          onOpenChange={page.setDetailOpen}
          detail={page.logDetail}
          loading={page.detailLoading}
          projectId={page.projectId}
        />
      ) : null}
    </div>
  )
}

export default ApiAutomationDashboardPage
