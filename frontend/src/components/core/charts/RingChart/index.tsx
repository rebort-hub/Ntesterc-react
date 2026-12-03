import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import { DEFAULT_CHART_COLORS, legendConfig, useChartThemeTokens, useEcharts } from '@/hooks/useEcharts'

interface RingChartDataItem {
  name: string
  value: number
}

interface RingChartProps {
  height?: string
  loading?: boolean
  colors?: string[]
  data: RingChartDataItem[]
  innerRadius?: string
  outerRadius?: string
  showTooltip?: boolean
  showLegend?: boolean
  legendPosition?: 'top' | 'bottom' | 'left' | 'right'
  /** 环心主文案，如「总消耗」 */
  centerLabel?: string
  /** 环心数值文案 */
  centerValue?: string
  /** 环心副文案，如「最近 7 天」 */
  centerSubLabel?: string
  /** 侧边图例名称最大长度*/
  legendNameMaxLen?: number
  className?: string
  style?: React.CSSProperties
}

function truncateName(name: string, maxLen: number) {
  if (name.length <= maxLen) return name
  return `${name.slice(0, Math.max(1, maxLen - 1))}…`
}

function parseRadiusPct(value: string) {
  const n = Number.parseFloat(value)
  return Number.isFinite(n) ? n : 0
}

function resolvePieRadius(
  innerRadius: string,
  outerRadius: string,
  sideLegend: boolean,
  hasCenter: boolean,
) {
  let innerN = parseRadiusPct(innerRadius)
  let outerN = parseRadiusPct(outerRadius)

  if (hasCenter) {
    innerN = Math.max(innerN, sideLegend ? 60 : 56)
    outerN = Math.max(outerN, innerN + 11)
  } else if (sideLegend && innerRadius === '60%' && outerRadius === '80%') {
    innerN = 45
    outerN = 66
  }

  outerN = Math.min(outerN, 82)
  return [`${innerN}%`, `${outerN}%`] as [string, string]
}

function RingChart({
  height = '400px',
  loading = false,
  colors = DEFAULT_CHART_COLORS,
  data,
  innerRadius = '60%',
  outerRadius = '80%',
  showTooltip = true,
  showLegend = false,
  legendPosition = 'bottom',
  centerLabel,
  centerValue,
  centerSubLabel,
  legendNameMaxLen = 16,
  className = '',
  style,
}: RingChartProps) {
  const sideLegend = legendPosition === 'right' || legendPosition === 'left'
  const theme = useChartThemeTokens()
  const hasCenter = Boolean(centerLabel || centerValue || centerSubLabel)
  const compactCenter = Number.parseInt(height, 10) <= 168
  const total = useMemo(() => data.reduce((sum, item) => sum + (item.value || 0), 0), [data])

  // 侧边图例时缩小环形并左移，避免与长文案重叠
  const pieCenter = sideLegend ? (legendPosition === 'right' ? ['26%', '50%'] : ['74%', '50%']) : ['50%', '50%']
  const pieRadius = resolvePieRadius(innerRadius, outerRadius, sideLegend, hasCenter)
  const centerOverlayLeft = sideLegend ? (legendPosition === 'right' ? '26%' : '74%') : '50%'

  const option = useMemo<EChartsCoreOption>(() => {
    const legend = legendConfig(showLegend, legendPosition)
    return {
      color: colors,
      tooltip: showTooltip
        ? { trigger: 'item', formatter: '{b}: {c} ({d}%)', confine: true }
        : undefined,
      legend: legend
        ? {
            ...(legend as Record<string, unknown>),
            left: legendPosition === 'right' ? '52%' : legendPosition === 'left' ? 0 : undefined,
            right: legendPosition === 'right' ? 8 : undefined,
            width: sideLegend ? '46%' : undefined,
            itemWidth: 10,
            itemHeight: 10,
            itemGap: 12,
            tooltip: { show: true },
            formatter: (name: string) => {
              const item = data.find((d) => d.name === name)
              if (!item) return truncateName(name, legendNameMaxLen)
              const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0.0'
              const short = truncateName(name, legendNameMaxLen)
              return `${short}  ${item.value.toLocaleString('zh-CN')} (${pct}%)`
            },
          }
        : undefined,
      series: [
        {
          type: 'pie',
          radius: pieRadius,
          center: pieCenter,
          padAngle: 2,
          itemStyle: { borderRadius: 4 },
          label: { show: false },
          data,
        },
      ],
    }
  }, [
    colors,
    data,
    legendNameMaxLen,
    legendPosition,
    pieCenter,
    pieRadius,
    showLegend,
    showTooltip,
    sideLegend,
    theme,
    total,
  ])

  const chartRef = useEcharts(option, loading)

  return (
    <div className={`relative ${className}`} style={{ height, width: '100%', ...style }}>
      <div ref={chartRef} className="size-full" />
      {centerLabel || centerValue ? (
        <div
          className="pointer-events-none absolute top-1/2 flex flex-col items-center justify-center text-center leading-none"
          style={{
            left: centerOverlayLeft,
            transform: 'translate(-50%, -50%)',
            maxWidth: compactCenter ? '52px' : '72px',
          }}
        >
          {centerLabel ? (
            <span
              className={compactCenter ? 'text-[10px] leading-[12px]' : 'text-[12px] leading-tight'}
              style={{ color: theme.muted }}
            >
              {centerLabel}
            </span>
          ) : null}
          {centerValue ? (
            <span
              className={
                compactCenter
                  ? 'mt-0.5 text-[14px] leading-[16px] font-semibold'
                  : 'mt-1 text-[13px] leading-tight font-semibold break-all'
              }
              style={{ color: theme.text }}
            >
              {centerValue}
            </span>
          ) : null}
          {centerSubLabel ? (
            <span
              className={
                compactCenter ? 'mt-0.5 text-[9px] leading-[11px]' : 'mt-0.5 text-[10px] leading-tight'
              }
              style={{ color: theme.muted }}
            >
              {centerSubLabel}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export default RingChart
