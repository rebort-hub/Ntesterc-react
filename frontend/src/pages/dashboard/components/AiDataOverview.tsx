import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Select from '@ntestercui/Select'
import LineChart from '@/components/core/charts/LineChart'
import RingChart from '@/components/core/charts/RingChart'
import { LazyWhenVisible } from '@/components/common/LazyWhenVisible'
import { LoadingOverlay } from '@/components/common/LoadingSpinner'
import DashboardKpiCard from '@/pages/dashboard/components/DashboardKpiCard'
import DashboardLoginRegion from '@/pages/dashboard/components/DashboardLoginRegion'
import DashboardRankList from '@/pages/dashboard/components/DashboardRankList'
import DashboardWelcomeCard from '@/pages/dashboard/components/DashboardWelcomeCard'
import TestDataOverview from '@/pages/dashboard/components/TestDataOverview'
import { getLoginStatisticsApi, type LoginStatisticsOut } from '@/api/dashboard'
import { getChatStatsApi, type AiChatStats } from '@/api/ai/session'
import {
  getAgentTokenRankApi,
  getChatTrendApi,
  getDeptTokenRankApi,
  getModelConsumptionApi,
  getTokenOverviewApi,
  getTokenTrendApi,
  getUserTokenRankApi,
  type AgentTokenRankItem,
  type DeptTokenRankItem,
  type ModelConsumptionOut,
  type TokenOverviewOut,
  type TokenStatsQuery,
  type UserTokenRankItem,
} from '@/api/ai/chatTokenStats'

const WEEKDAY_LABELS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function formatHeaderClock(date: Date) {
  const y = date.getFullYear()
  const m = pad2(date.getMonth() + 1)
  const d = pad2(date.getDate())
  const h = pad2(date.getHours())
  const mi = pad2(date.getMinutes())
  const s = pad2(date.getSeconds())
  return `${y}-${m}-${d} ${h}:${mi}:${s} ${WEEKDAY_LABELS[date.getDay()]}`
}

const EMPTY_OVERVIEW: TokenOverviewOut = {
  total_tokens: 0,
  total_chats: 0,
  active_users: 0,
  active_agents: 0,
  total_input_tokens: 0,
  total_output_tokens: 0,
  total_cached_tokens: 0,
  cache_hit_rate: 0,
}

const TIME_RANGE_ITEMS = [
  { id: 'day', value: 'day', label: '近1天' },
  { id: 'week', value: 'week', label: '近7天' },
  { id: 'month', value: 'month', label: '近30天' },
]

const MODEL_COLORS = ['#3b82f6', '#8b5cf6', '#22c55e', '#f59e0b', '#64748b', '#06b6d4', '#ec4899']

function formatNumber(value: number) {
  return (value ?? 0).toLocaleString('zh-CN')
}

function calcTrend(data: number[]) {
  if (data.length < 2) return null
  const previous = data[data.length - 2]
  const current = data[data.length - 1]
  if (!previous) return current ? 100 : null
  return ((current - previous) / previous) * 100
}

function shortDateLabel(date: string) {
  if (!date) return date
  const parts = date.split('-')
  if (parts.length >= 3) return `${parts[1]}-${parts[2]}`
  return date
}

function AiDataOverview() {
  const [bootLoading, setBootLoading] = useState(true)
  const [chartLoading, setChartLoading] = useState(false)
  const [rankLoading, setRankLoading] = useState(false)
  const [ranksRequested, setRanksRequested] = useState(false)
  const skipRangeReloadRef = useRef(true)
  const [now, setNow] = useState(() => new Date())
  const [systemStats, setSystemStats] = useState<AiChatStats | null>(null)
  const [query, setQuery] = useState<TokenStatsQuery>({ time_range: 'week' })
  const [overview, setOverview] = useState<TokenOverviewOut>(EMPTY_OVERVIEW)
  const [deptRank, setDeptRank] = useState<DeptTokenRankItem[]>([])
  const [agentRank, setAgentRank] = useState<AgentTokenRankItem[]>([])
  const [userRank, setUserRank] = useState<UserTokenRankItem[]>([])
  const [tokenTrendDates, setTokenTrendDates] = useState<string[]>([])
  const [tokenTrendData, setTokenTrendData] = useState<number[]>([])
  const [chatTrendDates, setChatTrendDates] = useState<string[]>([])
  const [chatTrendData, setChatTrendData] = useState<number[]>([])
  const [modelData, setModelData] = useState<{ name: string; value: number; percentage: number }[]>([])
  const [modelTotal, setModelTotal] = useState(0)
  const [loginLocations, setLoginLocations] = useState<{ name: string; value: number }[]>([])

  const tokenTrendPercent = useMemo(() => calcTrend(tokenTrendData), [tokenTrendData])
  const chatTrendPercent = useMemo(() => calcTrend(chatTrendData), [chatTrendData])
  const cacheHitPercent = Math.max(0, Math.min(100, overview.cache_hit_rate ?? 0))

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const agentRankItems = useMemo(
    () => agentRank.map((item) => ({ name: item.agent_name || '未知智能体', value: item.total_tokens ?? 0 })),
    [agentRank],
  )
  const deptRankItems = useMemo(
    () => deptRank.map((item) => ({ name: item.dept_name || '未知部门', value: item.total_tokens ?? 0 })),
    [deptRank],
  )
  const userRankItems = useMemo(
    () =>
      userRank.map((item) => ({
        name: item.user_name || '未知用户',
        value: item.total_tokens ?? 0,
        avatar: item.avatar,
      })),
    [userRank],
  )

  const tokenTrendLabels = useMemo(() => tokenTrendDates.map(shortDateLabel), [tokenTrendDates])
  const chatTrendLabels = useMemo(() => chatTrendDates.map(shortDateLabel), [chatTrendDates])

  const loadSystemStats = useCallback(async () => {
    try {
      const res = (await getChatStatsApi()) as unknown as AiChatStats | null
      setSystemStats(res ?? null)
    } catch {
      setSystemStats(null)
    }
  }, [])

  const loadLoginStats = useCallback(async () => {
    try {
      const res = (await getLoginStatisticsApi()) as unknown as LoginStatisticsOut | null
      // 与系统日志「登录地点」字段保持一致，不做截断/拆分
      setLoginLocations(
        (res?.locationDistribution ?? []).map((item) => ({
          name: String(item.name || '').trim() || '未知',
          value: item.value,
        })),
      )
    } catch {
      setLoginLocations([])
    }
  }, [])

  const loadTokenCharts = useCallback(async () => {
    setChartLoading(true)
    const q = { ...query }
    try {
      const [ov, tokenTrend, chatTrend, modelCons] = await Promise.all([
        getTokenOverviewApi(q),
        getTokenTrendApi(q),
        getChatTrendApi(q),
        getModelConsumptionApi(q),
      ])

      setOverview(((ov as unknown) as TokenOverviewOut) ?? EMPTY_OVERVIEW)

      const tt = (tokenTrend as unknown) as { dates?: string[]; items?: { total_tokens: number }[] }
      setTokenTrendDates(tt?.dates ?? [])
      setTokenTrendData((tt?.items ?? []).map((i) => i.total_tokens))

      const ct = (chatTrend as unknown) as { dates?: string[]; items?: { chat_count: number }[] }
      setChatTrendDates(ct?.dates ?? [])
      setChatTrendData((ct?.items ?? []).map((i) => i.chat_count))

      const mc = (modelCons as unknown) as ModelConsumptionOut
      setModelTotal(mc?.total ?? 0)
      setModelData(
        (mc?.items ?? []).map((i) => ({
          name: i.model_name || '未知',
          value: i.tokens,
          percentage: i.percentage ?? 0,
        })),
      )
    } catch {
      /* 统计接口失败时保持默认空态 */
    } finally {
      setChartLoading(false)
    }
  }, [query])

  const loadTokenRanks = useCallback(async () => {
    setRankLoading(true)
    const q = { ...query }
    try {
      const [dept, agent, users] = await Promise.all([
        getDeptTokenRankApi({ ...q, page_no: 1, page_size: 10 }),
        getAgentTokenRankApi({ ...q, page_no: 1, page_size: 10 }),
        getUserTokenRankApi({ ...q, page_no: 1, page_size: 10 }),
      ])
      setDeptRank(((dept as unknown) as { items?: DeptTokenRankItem[] })?.items ?? [])
      setAgentRank(((agent as unknown) as { items?: AgentTokenRankItem[] })?.items ?? [])
      setUserRank(((users as unknown) as { items?: UserTokenRankItem[] })?.items ?? [])
    } catch {
      setDeptRank([])
      setAgentRank([])
      setUserRank([])
    } finally {
      setRankLoading(false)
    }
  }, [query])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setBootLoading(true)
      try {
        await loadSystemStats()
      } finally {
        if (!cancelled) setBootLoading(false)
      }
      void loadLoginStats()
      void loadTokenCharts()
    })()
    return () => {
      cancelled = true
    }
    // 仅首屏引导数据；时间范围变更见下方 effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (skipRangeReloadRef.current) {
      skipRangeReloadRef.current = false
      return
    }
    void loadTokenCharts()
    if (ranksRequested) void loadTokenRanks()
  }, [loadTokenCharts, loadTokenRanks, query.time_range, ranksRequested])

  const requestRankData = useCallback(() => {
    setRanksRequested(true)
  }, [])

  useEffect(() => {
    if (!ranksRequested) return
    void loadTokenRanks()
  }, [loadTokenRanks, query.time_range, ranksRequested])

  const onTimeRangeChange = (value: string) => {
    setQuery({ time_range: value as TokenStatsQuery['time_range'] })
  }

  return (
    <div className="dashboard-overview relative">
      <div className="dashboard-page-header">
        <h1 className="dashboard-page-header__title">控制台</h1>
        <div className="dashboard-page-header__actions">
          <span className="dashboard-page-header__clock">{formatHeaderClock(now)}</span>
          <Select
            size="sm"
            className="dashboard-page-header__range"
            value={query.time_range || 'week'}
            onValueChange={onTimeRangeChange}
            items={TIME_RANGE_ITEMS}
          />
        </div>
      </div>

      <div className="dashboard-hero-grid relative">
        {bootLoading ? <LoadingOverlay className="bg-background/70" /> : null}
        <DashboardWelcomeCard />
        <div className="dashboard-kpi-main">
          <DashboardKpiCard
            icon="ri:user-3-line"
            iconVariant="user"
            label="系统累计用户数"
            value={formatNumber(systemStats?.user_count ?? 0)}
          />
          <DashboardKpiCard
            icon="ri:robot-2-line"
            iconVariant="agent"
            label="智能体数"
            value={formatNumber(systemStats?.agent_count ?? 0)}
          />
          <DashboardKpiCard
            icon="ri:chat-3-line"
            iconVariant="chat"
            label="累计对话数"
            value={formatNumber(systemStats?.chat_count ?? 0)}
            trend={chatTrendPercent}
          />
          <DashboardKpiCard
            icon="ri:coin-line"
            iconVariant="token"
            label="累计消耗 Token 数"
            value={formatNumber(systemStats?.total_tokens ?? 0)}
            trend={tokenTrendPercent}
          />
        </div>
      </div>

      <div className="dashboard-sub-metrics">
        <DashboardKpiCard
          compact
          icon="ri:database-2-line"
          iconVariant="range-token"
          label="区间总 Token 数"
          value={formatNumber(overview.total_tokens ?? 0)}
        />
        <DashboardKpiCard
          compact
          icon="ri:message-3-line"
          iconVariant="range-chat"
          label="区间总对话数"
          value={formatNumber(overview.total_chats ?? 0)}
        />
        <DashboardKpiCard
          compact
          icon="ri:user-star-line"
          iconVariant="active-user"
          label="活跃用户数"
          value={formatNumber(overview.active_users ?? 0)}
        />
        <DashboardKpiCard
          compact
          icon="ri:robot-line"
          iconVariant="active-agent"
          label="活跃智能体"
          value={formatNumber(overview.active_agents ?? 0)}
        />
      </div>

      <LazyWhenVisible
        minHeight="420px"
        fallback={<div className="dashboard-lazy-placeholder">测试数据概览加载中…</div>}
      >
        <TestDataOverview />
      </LazyWhenVisible>

      <LazyWhenVisible
        minHeight="320px"
        fallback={<div className="dashboard-lazy-placeholder">图表加载中…</div>}
        onVisible={requestRankData}
      >
        <div className="dashboard-mid-grid">
          <div className="dashboard-panel">
            <div className="dashboard-panel__header">
              <h3 className="dashboard-panel__title">Token 消耗趋势</h3>
            </div>
            <div className="dashboard-panel__body">
              <LineChart
                height="280px"
                data={tokenTrendData}
                xAxisData={tokenTrendLabels}
                showAreaColor
                colors={['#3b82f6']}
                loading={chartLoading}
                showSplitLine
              />
            </div>
          </div>

          <div className="dashboard-panel">
            <div className="dashboard-panel__header">
              <h3 className="dashboard-panel__title">模型消耗占比</h3>
            </div>
            <div className="dashboard-panel__body">
              <RingChart
                height="280px"
                data={modelData}
                colors={MODEL_COLORS}
                loading={chartLoading}
                showLegend
                legendPosition="right"
                legendNameMaxLen={14}
                innerRadius="45%"
                outerRadius="66%"
                centerLabel="总消耗"
                centerValue={`${formatNumber(modelTotal)} Token`}
              />
            </div>
          </div>

          <div className="dashboard-panel">
            <div className="dashboard-panel__header">
              <h3 className="dashboard-panel__title">智能体 Token 消耗排名 TOP10</h3>
            </div>
            <div className="dashboard-panel__body dashboard-panel__body--scroll">
              {rankLoading ? (
                <div className="dashboard-lazy-placeholder dashboard-lazy-placeholder--inline">排名加载中…</div>
              ) : (
                <DashboardRankList items={agentRankItems} />
              )}
            </div>
          </div>
        </div>
      </LazyWhenVisible>

      <LazyWhenVisible
        minHeight="360px"
        fallback={<div className="dashboard-lazy-placeholder">更多统计加载中…</div>}
        onVisible={requestRankData}
      >
        <div className="dashboard-bot-grid">
        <div className="dashboard-panel">
          <div className="dashboard-panel__header">
            <h3 className="dashboard-panel__title">部门消耗 Token 排名 TOP10</h3>
          </div>
          <div className="dashboard-panel__body dashboard-panel__body--scroll">
            {rankLoading ? (
              <div className="dashboard-lazy-placeholder dashboard-lazy-placeholder--inline">排名加载中…</div>
            ) : (
              <DashboardRankList items={deptRankItems} />
            )}
          </div>
        </div>

        <div className="dashboard-panel">
          <div className="dashboard-panel__header">
            <h3 className="dashboard-panel__title">人员消耗 Token 排名 TOP10</h3>
          </div>
          <div className="dashboard-panel__body dashboard-panel__body--scroll">
            {rankLoading ? (
              <div className="dashboard-lazy-placeholder dashboard-lazy-placeholder--inline">排名加载中…</div>
            ) : (
              <DashboardRankList items={userRankItems} showAvatar />
            )}
          </div>
        </div>

        <div className="dashboard-panel dashboard-panel--detail">
          <div className="dashboard-panel__header">
            <h3 className="dashboard-panel__title">Token 明细分析</h3>
          </div>
          <div className="dashboard-detail-stats">
            <div className="dashboard-detail-stats__item">
              <span className="dashboard-detail-stats__label">缓存命中率</span>
              <span className="dashboard-detail-stats__value text-primary">{cacheHitPercent.toFixed(1)}%</span>
            </div>
            <div className="dashboard-detail-stats__item">
              <span className="dashboard-detail-stats__label">节省 Token</span>
              <span className="dashboard-detail-stats__value">{formatNumber(overview.total_cached_tokens ?? 0)}</span>
            </div>
            <div className="dashboard-detail-stats__item">
              <span className="dashboard-detail-stats__label">区间输入 Token</span>
              <span className="dashboard-detail-stats__value">{formatNumber(overview.total_input_tokens ?? 0)}</span>
            </div>
            <div className="dashboard-detail-stats__item">
              <span className="dashboard-detail-stats__label">区间输出 Token</span>
              <span className="dashboard-detail-stats__value">{formatNumber(overview.total_output_tokens ?? 0)}</span>
            </div>
          </div>
          <div className="dashboard-panel__subheader">对话趋势图</div>
          <LineChart
            height="160px"
            data={chatTrendData}
            xAxisData={chatTrendLabels}
            showAreaColor
            colors={['#8b5cf6']}
            loading={chartLoading}
            showSplitLine
          />
        </div>

        <div className="dashboard-panel">
          <div className="dashboard-panel__header">
            <h3 className="dashboard-panel__title">登录地点 TOP10</h3>
          </div>
          <div className="dashboard-panel__body">
            <DashboardLoginRegion items={loginLocations} />
          </div>
        </div>
        </div>
      </LazyWhenVisible>
    </div>
  )
}

export default AiDataOverview
