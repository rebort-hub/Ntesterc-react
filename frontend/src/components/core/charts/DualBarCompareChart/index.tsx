import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import { legendConfig, useEcharts } from '@/hooks/useEcharts'

interface DualBarCompareChartProps {
  height?: string
  loading?: boolean
  colors?: string[]
  positiveData: number[]
  negativeData: number[]
  xAxisData: string[]
  positiveName?: string
  negativeName?: string
  barWidth?: number
  yAxisMin?: number
  yAxisMax?: number
  showAxisLabel?: boolean
  showAxisLine?: boolean
  showSplitLine?: boolean
  showTooltip?: boolean
  showLegend?: boolean
  legendPosition?: 'top' | 'bottom' | 'left' | 'right'
  className?: string
  style?: React.CSSProperties
}

function DualBarCompareChart({
  height = '400px',
  loading = false,
  colors = ['#1677ff', '#52c41a'],
  positiveData,
  negativeData,
  xAxisData,
  positiveName = '正向数据',
  negativeName = '负向数据',
  barWidth = 16,
  yAxisMin = -100,
  yAxisMax = 100,
  showAxisLabel = true,
  showAxisLine = false,
  showSplitLine = false,
  showTooltip = true,
  showLegend = false,
  legendPosition = 'bottom',
  className = '',
  style,
}: DualBarCompareChartProps) {
  const option = useMemo<EChartsCoreOption>(() => {
    const processedNegativeData = negativeData.map((val) => (val > 0 ? -val : val))
    return {
      color: colors,
      tooltip: showTooltip ? { trigger: 'axis' } : undefined,
      legend: legendConfig(showLegend, legendPosition),
      grid: { left: 40, right: 20, top: showLegend ? 40 : 20, bottom: 30 },
      xAxis: {
        type: 'category',
        data: xAxisData,
        axisLabel: { show: showAxisLabel },
        axisLine: { show: showAxisLine },
        axisTick: { show: showAxisLine },
      },
      yAxis: {
        type: 'value',
        min: yAxisMin,
        max: yAxisMax,
        axisLabel: { show: showAxisLabel },
        axisLine: { show: showAxisLine },
        axisTick: { show: showAxisLine },
        splitLine: { show: showSplitLine },
      },
      series: [
        {
          name: negativeName,
          type: 'bar',
          data: processedNegativeData,
          barWidth,
          itemStyle: { borderRadius: [0, 0, 10, 10], color: colors[1] },
        },
        {
          name: positiveName,
          type: 'bar',
          data: positiveData,
          barWidth,
          itemStyle: { borderRadius: [10, 10, 0, 0], color: colors[0] },
        },
      ],
    }
  }, [
    barWidth,
    colors,
    legendPosition,
    negativeData,
    negativeName,
    positiveData,
    positiveName,
    showAxisLabel,
    showAxisLine,
    showLegend,
    showSplitLine,
    showTooltip,
    xAxisData,
    yAxisMax,
    yAxisMin,
  ])

  const chartRef = useEcharts(option, loading)

  return <div ref={chartRef} className={className} style={{ height, width: '100%', ...style }} />
}

export default DualBarCompareChart
