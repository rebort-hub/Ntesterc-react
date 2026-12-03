import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import { DEFAULT_CHART_COLORS, legendConfig, useEcharts } from '@/hooks/useEcharts'

interface RadarDataItem {
  name: string
  data: number[]
}

interface RadarChartProps {
  height?: string
  loading?: boolean
  colors?: string[]
  data: RadarDataItem[]
  indicator?: Array<{ name: string; max?: number }>
  showAxisLabel?: boolean
  showAxisLine?: boolean
  showTooltip?: boolean
  showLegend?: boolean
  legendPosition?: 'top' | 'bottom' | 'left' | 'right'
  className?: string
  style?: React.CSSProperties
}

function RadarChart({
  height = '400px',
  loading = false,
  colors = DEFAULT_CHART_COLORS,
  data,
  indicator,
  showAxisLabel = true,
  showAxisLine = true,
  showTooltip = true,
  showLegend = false,
  legendPosition = 'bottom',
  className = '',
  style,
}: RadarChartProps) {
  const option = useMemo<EChartsCoreOption>(() => {
    const indicators =
      indicator ||
      (data[0]?.data || []).map((_, index) => ({
        name: `指标${index + 1}`,
        max: 100,
      }))

    return {
      color: colors,
      tooltip: showTooltip ? {} : undefined,
      legend: legendConfig(showLegend, legendPosition),
      radar: {
        indicator: indicators,
        axisName: { show: showAxisLabel },
        axisLine: { show: showAxisLine },
        splitLine: { show: showAxisLine },
      },
      series: [
        {
          type: 'radar',
          data: data.map((item) => ({
            name: item.name,
            value: item.data,
          })),
          areaStyle: { opacity: 0.2 },
        },
      ],
    }
  }, [colors, data, indicator, legendPosition, showAxisLabel, showAxisLine, showLegend, showTooltip])

  const chartRef = useEcharts(option, loading)

  return <div ref={chartRef} className={className} style={{ height, width: '100%', ...style }} />
}

export default RadarChart
