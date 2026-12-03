import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import { DEFAULT_CHART_COLORS, legendConfig, useChartThemeTokens, useEcharts } from '@/hooks/useEcharts'

interface BarDataItem {
  name: string
  data: number[]
  barWidth?: string | number
  stack?: string
}

interface BarChartProps {
  height?: string
  loading?: boolean
  colors?: string[]
  borderRadius?: number
  data?: number[] | BarDataItem[]
  xAxisData?: string[]
  barWidth?: string | number
  stack?: boolean
  showAxisLabel?: boolean
  showAxisLine?: boolean
  showSplitLine?: boolean
  showTooltip?: boolean
  showLegend?: boolean
  legendPosition?: 'top' | 'bottom' | 'left' | 'right'
  className?: string
  style?: React.CSSProperties
}

function BarChart({
  height = '400px',
  loading = false,
  colors = DEFAULT_CHART_COLORS,
  borderRadius = 4,
  data = [0, 0, 0, 0, 0, 0, 0],
  xAxisData = [],
  barWidth = '40%',
  stack = false,
  showAxisLabel = true,
  showAxisLine = true,
  showSplitLine = true,
  showTooltip = true,
  showLegend = false,
  legendPosition = 'bottom',
  className = '',
  style,
}: BarChartProps) {
  const theme = useChartThemeTokens()
  const isMultipleData = Array.isArray(data) && data.length > 0 && typeof data[0] === 'object' && 'name' in data[0]

  const option = useMemo<EChartsCoreOption>(() => {
    const series = isMultipleData
      ? (data as BarDataItem[]).map((seriesItem) => ({
          name: seriesItem.name,
          type: 'bar' as const,
          data: seriesItem.data,
          barWidth: seriesItem.barWidth ?? barWidth,
          stack: stack ? seriesItem.stack || 'total' : undefined,
          itemStyle: { borderRadius: [borderRadius, borderRadius, 0, 0] },
        }))
      : [
          {
            type: 'bar' as const,
            data: data as number[],
            barWidth,
            itemStyle: { borderRadius: [borderRadius, borderRadius, 0, 0] },
          },
        ]

    return {
      color: colors,
      tooltip: showTooltip ? { trigger: 'axis' } : undefined,
      legend: legendConfig(showLegend && isMultipleData, legendPosition),
      grid: { left: 40, right: 20, top: showLegend ? 40 : 20, bottom: 30 },
      xAxis: {
        type: 'category',
        data: xAxisData,
        axisLabel: { show: showAxisLabel, color: theme.muted, fontSize: 12 },
        axisLine: { show: showAxisLine, lineStyle: { color: theme.axisLine } },
        axisTick: { show: showAxisLine, lineStyle: { color: theme.axisLine } },
      },
      yAxis: {
        type: 'value',
        axisLabel: { show: showAxisLabel, color: theme.muted, fontSize: 12 },
        axisLine: { show: showAxisLine, lineStyle: { color: theme.axisLine } },
        axisTick: { show: showAxisLine, lineStyle: { color: theme.axisLine } },
        splitLine: { show: showSplitLine, lineStyle: { color: theme.splitLine } },
      },
      series,
    }
  }, [
    barWidth,
    borderRadius,
    colors,
    data,
    isMultipleData,
    legendPosition,
    showAxisLabel,
    showAxisLine,
    showLegend,
    showSplitLine,
    showTooltip,
    stack,
    theme,
    xAxisData,
  ])

  const chartRef = useEcharts(option, loading)

  return <div ref={chartRef} className={className} style={{ height, width: '100%', ...style }} />
}

export default BarChart
