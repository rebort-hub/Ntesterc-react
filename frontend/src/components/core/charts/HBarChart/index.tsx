import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import { DEFAULT_CHART_COLORS, legendConfig, useChartThemeTokens, useEcharts } from '@/hooks/useEcharts'

interface HBarDataItem {
  name: string
  data: number[]
  barWidth?: string | number
  stack?: string
}

interface HBarChartProps {
  height?: string
  loading?: boolean
  colors?: string[]
  data?: number[] | HBarDataItem[]
  xAxisData?: string[]
  barWidth?: string | number
  stack?: boolean
  showAxisLabel?: boolean
  showAxisLine?: boolean
  showSplitLine?: boolean
  showTooltip?: boolean
  showLegend?: boolean
  legendPosition?: 'top' | 'bottom' | 'left' | 'right'
  gridLeft?: number
  className?: string
  style?: React.CSSProperties
}

function HBarChart({
  height = '400px',
  loading = false,
  colors = DEFAULT_CHART_COLORS,
  data = [0, 0, 0, 0, 0, 0, 0],
  xAxisData = [],
  barWidth = '36%',
  stack = false,
  showAxisLabel = true,
  showAxisLine = true,
  showSplitLine = true,
  showTooltip = true,
  showLegend = false,
  legendPosition = 'bottom',
  gridLeft = 80,
  className = '',
  style,
}: HBarChartProps) {
  const theme = useChartThemeTokens()
  const isMultipleData = Array.isArray(data) && data.length > 0 && typeof data[0] === 'object' && 'name' in data[0]

  const option = useMemo<EChartsCoreOption>(() => {
    const series = isMultipleData
      ? (data as HBarDataItem[]).map((seriesItem) => ({
          name: seriesItem.name,
          type: 'bar' as const,
          data: seriesItem.data,
          barWidth: seriesItem.barWidth ?? barWidth,
          stack: stack ? seriesItem.stack || 'total' : undefined,
        }))
      : [{ type: 'bar' as const, data: data as number[], barWidth }]

    return {
      color: colors,
      tooltip: showTooltip ? { trigger: 'axis', axisPointer: { type: 'shadow' } } : undefined,
      legend: legendConfig(showLegend && isMultipleData, legendPosition),
      grid: { left: gridLeft, right: 20, top: showLegend ? 40 : 20, bottom: 20 },
      xAxis: {
        type: 'value',
        axisLabel: { show: showAxisLabel, color: theme.muted, fontSize: 12 },
        axisLine: { show: showAxisLine, lineStyle: { color: theme.axisLine } },
        axisTick: { show: showAxisLine, lineStyle: { color: theme.axisLine } },
        splitLine: { show: showSplitLine, lineStyle: { color: theme.splitLine } },
      },
      yAxis: {
        type: 'category',
        data: xAxisData,
        axisLabel: { show: showAxisLabel, color: theme.muted, fontSize: 12 },
        axisLine: { show: showAxisLine, lineStyle: { color: theme.axisLine } },
        axisTick: { show: showAxisLine, lineStyle: { color: theme.axisLine } },
      },
      series,
    }
  }, [
    barWidth,
    colors,
    data,
    gridLeft,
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

export default HBarChart
