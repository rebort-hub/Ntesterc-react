import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import { legendConfig, useEcharts } from '@/hooks/useEcharts'

interface ScatterDataItem {
  x: number
  y: number
}

interface ScatterChartProps {
  height?: string
  loading?: boolean
  colors?: string[]
  data: ScatterDataItem[]
  showAxisLabel?: boolean
  showAxisLine?: boolean
  showSplitLine?: boolean
  showTooltip?: boolean
  showLegend?: boolean
  legendPosition?: 'top' | 'bottom' | 'left' | 'right'
  className?: string
  style?: React.CSSProperties
}

function ScatterChart({
  height = '400px',
  loading = false,
  colors = ['#1677ff'],
  data,
  showAxisLabel = true,
  showAxisLine = true,
  showSplitLine = true,
  showTooltip = true,
  showLegend = false,
  legendPosition = 'bottom',
  className = '',
  style,
}: ScatterChartProps) {
  const option = useMemo<EChartsCoreOption>(
    () => ({
      color: colors,
      tooltip: showTooltip
        ? {
            trigger: 'item',
            formatter: (params: any) => {
              const value = params?.value || []
              return `X: ${value[0]}<br/>Y: ${value[1]}`
            },
          }
        : undefined,
      legend: legendConfig(showLegend, legendPosition),
      grid: { left: 40, right: 20, top: 20, bottom: 30 },
      xAxis: {
        type: 'value',
        axisLabel: { show: showAxisLabel },
        axisLine: { show: showAxisLine },
        axisTick: { show: showAxisLine },
        splitLine: { show: showSplitLine },
      },
      yAxis: {
        type: 'value',
        axisLabel: { show: showAxisLabel },
        axisLine: { show: showAxisLine },
        axisTick: { show: showAxisLine },
        splitLine: { show: showSplitLine },
      },
      series: [
        {
          type: 'scatter',
          data: data.map((item) => [item.x, item.y]),
          symbolSize: 10,
        },
      ],
    }),
    [colors, data, legendPosition, showAxisLabel, showAxisLine, showLegend, showSplitLine, showTooltip],
  )

  const chartRef = useEcharts(option, loading)

  return <div ref={chartRef} className={className} style={{ height, width: '100%', ...style }} />
}

export default ScatterChart
