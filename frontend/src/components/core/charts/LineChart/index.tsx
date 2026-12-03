import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import { DEFAULT_CHART_COLORS, legendConfig, useChartThemeTokens, useEcharts } from '@/hooks/useEcharts'

interface LineDataItem {
  name: string
  data: number[]
  smooth?: boolean
  symbol?: string
  symbolSize?: number
  lineWidth?: number
  showAreaColor?: boolean
  areaStyle?: {
    startOpacity?: number
    endOpacity?: number
  }
}

interface LineChartProps {
  height?: string
  loading?: boolean
  colors?: string[]
  data?: number[] | LineDataItem[]
  xAxisData?: string[]
  lineWidth?: number
  showAreaColor?: boolean
  smooth?: boolean
  symbol?: string
  symbolSize?: number
  showAxisLabel?: boolean
  showAxisLine?: boolean
  showSplitLine?: boolean
  showTooltip?: boolean
  showLegend?: boolean
  legendPosition?: 'top' | 'bottom' | 'left' | 'right'
  className?: string
  style?: React.CSSProperties
}

function LineChart({
  height = '400px',
  loading = false,
  colors = DEFAULT_CHART_COLORS,
  data = [0, 0, 0, 0, 0, 0, 0],
  xAxisData = [],
  lineWidth = 2.5,
  showAreaColor = false,
  smooth = true,
  symbol = 'none',
  symbolSize = 6,
  showAxisLabel = true,
  showAxisLine = true,
  showSplitLine = true,
  showTooltip = true,
  showLegend = false,
  legendPosition = 'bottom',
  className = '',
  style,
}: LineChartProps) {
  const theme = useChartThemeTokens()
  const isMultipleData = Array.isArray(data) && data.length > 0 && typeof data[0] === 'object' && 'name' in data[0]

  const option = useMemo<EChartsCoreOption>(() => {
    const series = isMultipleData
      ? (data as LineDataItem[]).map((seriesItem, index) => ({
          name: seriesItem.name,
          type: 'line' as const,
          data: seriesItem.data,
          smooth: seriesItem.smooth ?? smooth,
          symbol: seriesItem.symbol ?? symbol,
          symbolSize: seriesItem.symbolSize ?? symbolSize,
          lineStyle: { width: seriesItem.lineWidth ?? lineWidth, color: colors[index % colors.length] },
          itemStyle: { color: colors[index % colors.length] },
          areaStyle:
            seriesItem.showAreaColor || showAreaColor
              ? {
                  color: colors[index % colors.length],
                  opacity: seriesItem.areaStyle?.startOpacity ?? 0.15,
                }
              : undefined,
        }))
      : [
          {
            type: 'line' as const,
            data: data as number[],
            smooth,
            symbol,
            symbolSize,
            lineStyle: { width: lineWidth, color: colors[0] },
            itemStyle: { color: colors[0] },
            areaStyle: showAreaColor ? { color: colors[0], opacity: 0.15 } : undefined,
          },
        ]

    return {
      color: colors,
      tooltip: showTooltip ? { trigger: 'axis', confine: true } : undefined,
      legend: legendConfig(showLegend && isMultipleData, legendPosition),
      grid: {
        left: 48,
        right: 20,
        top: showLegend ? 40 : 24,
        bottom: showLegend && legendPosition === 'bottom' ? 40 : 36,
      },
      xAxis: {
        type: 'category',
        data: xAxisData,
        axisLabel: { show: showAxisLabel, color: theme.muted, fontSize: 12, hideOverlap: true },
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
    colors,
    data,
    isMultipleData,
    legendPosition,
    lineWidth,
    showAreaColor,
    showAxisLabel,
    showAxisLine,
    showLegend,
    showSplitLine,
    showTooltip,
    smooth,
    symbol,
    symbolSize,
    theme,
    xAxisData,
  ])

  const chartRef = useEcharts(option, loading)

  return <div ref={chartRef} className={className} style={{ height, width: '100%', ...style }} />
}

export default LineChart
