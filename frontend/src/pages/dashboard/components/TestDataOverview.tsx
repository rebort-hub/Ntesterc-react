import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar } from '@ntestercui/Avatar'
import Select from '@ntestercui/Select'
import LineChart from '@/components/core/charts/LineChart'
import RingChart from '@/components/core/charts/RingChart'
import SvgIcon from '@/components/core/base/SvgIcon'
import { LazyWhenVisible } from '@/components/common/LazyWhenVisible'
import { LoadingOverlay } from '@/components/common/LoadingSpinner'
import { getProjectDashboardOverviewApi } from '@/api/project'
import { resolveUserAvatar } from '@/utils/modules/system/userAvatar'
import { cn } from '@/lib/utils'

const EMPTY_OVERVIEW: Api.ProjectModule.DashboardOverview = {
  kpis: {
    total_cases: 0,
    reviewed_cases: 0,
    exec_count: 0,
    pass_rate: 0,
    total_defects: 0,
    trends: { cases: 0, reviewed: 0, exec: 0, pass: 0, defects: 0 },
  },
  exec_dist: [],
  priority_dist: [],
  defect_dist: [],
  pass_trend: { dates: [], rates: [] },
  project_rows: [],
  todos: { review: 0, pending: 0, defect: 0, plan: 0 },
  activities: [],
}

const TIME_RANGE_ITEMS = [
  { id: 'day', value: '7', label: '近7天' },
  { id: '14', value: '14', label: '近14天' },
  { id: '30', value: '30', label: '近30天' },
]

const EXEC_COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#8b5cf6', '#94a3b8']
const PRIORITY_COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e']
const DEFECT_COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e', '#94a3b8', '#a855f7', '#64748b']

const TODO_ITEMS = [
  { key: 'review' as const, label: '待评审用例', icon: 'ri:file-list-3-line', to: '/project/test-case' },
  { key: 'pending' as const, label: '未执行用例', icon: 'ri:play-circle-line', to: '/project/test-case' },
  { key: 'defect' as const, label: '待处理缺陷', icon: 'ri:bug-line', to: '/project/defect' },
  { key: 'plan' as const, label: '即将到期的测试计划 (7天内)', icon: 'ri:calendar-event-line', to: '/project/test-plan' },
]

function formatNumber(value: number) {
  return (value ?? 0).toLocaleString('zh-CN')
}

function formatPercent(value: number) {
  if (!Number.isFinite(value)) return '0.00%'
  return `${value.toFixed(2)}%`
}

interface TestKpiCardProps {
  label: string
  value: string
  trend?: number | null
  trendSuffix?: string
  icon: string
  iconClass: string
  sparkline?: number[]
}

function TestKpiCard({ label, value, trend, trendSuffix = '较上周', icon, iconClass, sparkline }: TestKpiCardProps) {
  return (
    <div className="test-kpi-card">
      <div className="test-kpi-card__top">
        <div className="test-kpi-card__text">
          <p className="test-kpi-card__label">{label}</p>
          <p className="test-kpi-card__value">{value}</p>
        </div>
        {sparkline?.length ? (
          <div className="test-kpi-card__spark">
            <LineChart
              height="36px"
              data={sparkline}
              xAxisData={sparkline.map((_, i) => String(i))}
              showAreaColor
              colors={['#3b82f6']}
              showAxisLabel={false}
              showAxisLine={false}
              showSplitLine={false}
              showTooltip={false}
              symbol="none"
              lineWidth={1.5}
            />
          </div>
        ) : (
          <div className={cn('test-kpi-card__icon', iconClass)}>
            <SvgIcon icon={icon} size={20} />
          </div>
        )}
      </div>
      {typeof trend === 'number' ? (
        <p className={cn('test-kpi-card__trend', trend >= 0 ? 'is-up' : 'is-down')}>
          {trendSuffix} {trend >= 0 ? '↑' : '↓'} {Math.abs(trend).toFixed(1)}%
        </p>
      ) : null}
    </div>
  )
}

function TestDataOverview() {
  const [loading, setLoading] = useState(false)
  const [trendDays, setTrendDays] = useState('7')
  const [overview, setOverview] = useState<Api.ProjectModule.DashboardOverview>(EMPTY_OVERVIEW)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const days = Number(trendDays) || 7
      const data = await getProjectDashboardOverviewApi(days)
      setOverview(data ?? EMPTY_OVERVIEW)
    } catch {
      setOverview(EMPTY_OVERVIEW)
    } finally {
      setLoading(false)
    }
  }, [trendDays])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const { kpis, exec_dist, priority_dist, defect_dist, pass_trend, project_rows, todos, activities } = overview

  const sparkline = useMemo(() => pass_trend.rates, [pass_trend.rates])

  return (
    <div className="test-overview relative">
      {loading ? <LoadingOverlay className="bg-background/70" /> : null}

      <div className="test-kpi-grid">
        <TestKpiCard
          label="用例总数"
          value={formatNumber(kpis.total_cases)}
          trend={kpis.trends.cases}
          icon="ri:file-list-2-line"
          iconClass="is-blue"
        />
        <TestKpiCard
          label="已评审用例数"
          value={formatNumber(kpis.reviewed_cases)}
          trend={kpis.trends.reviewed}
          icon="ri:checkbox-circle-line"
          iconClass="is-green"
        />
        <TestKpiCard
          label="执行次数"
          value={`${formatNumber(kpis.exec_count)} 次`}
          trend={kpis.trends.exec}
          icon="ri:play-circle-line"
          iconClass="is-blue"
        />
        <TestKpiCard
          label="通过率"
          value={formatPercent(kpis.pass_rate)}
          trend={kpis.trends.pass}
          icon="ri:line-chart-line"
          iconClass="is-blue"
          sparkline={sparkline}
        />
        <TestKpiCard
          label="缺陷总数"
          value={formatNumber(kpis.total_defects)}
          trend={kpis.trends.defects}
          icon="ri:bug-line"
          iconClass="is-orange"
        />
      </div>

      <LazyWhenVisible
        className="test-ring-grid"
        minHeight="280px"
        fallback={<div className="dashboard-lazy-placeholder">图表加载中…</div>}
      >
        <div className="dashboard-panel">
          <div className="dashboard-panel__header">
            <h3 className="dashboard-panel__title">用例执行情况</h3>
          </div>
          <RingChart
            height="240px"
            data={exec_dist}
            colors={EXEC_COLORS}
            showLegend
            legendPosition="right"
            centerLabel={`${formatNumber(kpis.exec_count)}`}
            centerValue="总次数"
          />
        </div>
        <div className="dashboard-panel">
          <div className="dashboard-panel__header">
            <h3 className="dashboard-panel__title">用例等级分布</h3>
          </div>
          <RingChart
            height="240px"
            data={priority_dist}
            colors={PRIORITY_COLORS}
            showLegend
            legendPosition="right"
            centerLabel={`${formatNumber(kpis.total_cases)}`}
            centerValue="总用例数"
          />
        </div>
        <div className="dashboard-panel">
          <div className="dashboard-panel__header">
            <h3 className="dashboard-panel__title">缺陷状态分布</h3>
          </div>
          <RingChart
            height="240px"
            data={defect_dist}
            colors={DEFECT_COLORS}
            showLegend
            legendPosition="right"
            centerLabel={`${formatNumber(kpis.total_defects)}`}
            centerValue="总缺陷数"
          />
        </div>
      </LazyWhenVisible>

      <div className="test-mid-grid">
        <LazyWhenVisible minHeight="280px" fallback={<div className="dashboard-lazy-placeholder">趋势图加载中…</div>}>
          <div className="dashboard-panel">
            <div className="dashboard-panel__header test-panel-header">
              <h3 className="dashboard-panel__title">通过率趋势</h3>
              <Select
                size="sm"
                className="w-28"
                value={trendDays}
                onValueChange={setTrendDays}
                items={TIME_RANGE_ITEMS}
              />
            </div>
            <LineChart
              height="260px"
              data={pass_trend.rates}
              xAxisData={pass_trend.dates}
              showAreaColor
              colors={['#3b82f6']}
              symbol="circle"
              symbolSize={6}
              showSplitLine
            />
          </div>
        </LazyWhenVisible>

        <div className="dashboard-panel">
          <div className="dashboard-panel__header test-panel-header">
            <h3 className="dashboard-panel__title">项目测试概况</h3>
            <Link to="/project/list" className="test-panel-link">
              全部项目 &gt;
            </Link>
          </div>
          <div className="test-project-table-wrap">
            <table className="test-project-table">
              <thead>
                <tr>
                  <th>项目名称</th>
                  <th>用例数</th>
                  <th>执行次数</th>
                  <th>通过率</th>
                  <th>缺陷数</th>
                  <th>负责人</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {project_rows.length ? (
                  project_rows.map((row) => (
                    <tr key={row.id}>
                      <td title={row.name}>{row.name}</td>
                      <td>{formatNumber(row.case_count)}</td>
                      <td>{formatNumber(row.exec_count)}</td>
                      <td>{formatPercent(row.pass_rate)}</td>
                      <td>{formatNumber(row.defect_count)}</td>
                      <td>{row.owner_name}</td>
                      <td>
                        <Link to="/project/test-case" className="test-panel-link">
                          查看
                        </Link>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="test-empty-cell">
                      暂无项目数据
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="test-bottom-grid">
        <div className="dashboard-panel">
          <div className="dashboard-panel__header">
            <h3 className="dashboard-panel__title">今日待办</h3>
          </div>
          <ul className="test-todo-list">
            {TODO_ITEMS.map((item) => (
              <li key={item.key}>
                <Link to={item.to} className="test-todo-item">
                  <span className="test-todo-item__icon">
                    <SvgIcon icon={item.icon} size={18} />
                  </span>
                  <span className="test-todo-item__label">{item.label}</span>
                  <span className="test-todo-item__value">{formatNumber(todos[item.key])}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="dashboard-panel">
          <div className="dashboard-panel__header test-panel-header">
            <h3 className="dashboard-panel__title">最近活动</h3>
            <Link to="/project/test-case" className="test-panel-link">
              全部活动 &gt;
            </Link>
          </div>
          <ul className="test-activity-list">
            {activities.length ? (
              activities.map((item) => (
                <li key={item.id} className="test-activity-item">
                  <Avatar
                    size="sm"
                    className="shrink-0"
                    src={resolveUserAvatar(item.avatar ?? undefined)}
                    fallback={item.user_name.slice(0, 1)}
                  />
                  <div className="test-activity-item__body">
                    <p className="test-activity-item__text">
                      <strong>{item.user_name}</strong> {item.action}
                    </p>
                    <span className="test-activity-item__module">{item.module}</span>
                  </div>
                  <span className="test-activity-item__time">{item.time_label}</span>
                </li>
              ))
            ) : (
              <li className="test-empty-cell">暂无活动</li>
            )}
          </ul>
        </div>
      </div>
    </div>
  )
}

export default TestDataOverview
