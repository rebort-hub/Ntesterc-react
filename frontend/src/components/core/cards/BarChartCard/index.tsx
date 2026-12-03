import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import { useEcharts } from '@/hooks/useEcharts'

interface BarChartCardProps {
  value: number
  label: string
  percentage: number
  date?: string
  height?: number
  color?: string
  chartData: number[]
  barWidth?: string | number
  isMiniChart?: boolean
  className?: string
  style?: React.CSSProperties
}

function BarChartCard({
  value,
  label,
  percentage,
  date,
  height = 176,
  color = '#1677ff',
  chartData,
  barWidth = '26%',
  isMiniChart = false,
  className = '',
  style,
}: BarChartCardProps) {
  const chartHeight = isMiniChart ? 60 : height - 80

  const option = useMemo<EChartsCoreOption>(
    () => ({
      grid: { left: 0, right: 0, top: 4, bottom: 0 },
      xAxis: { type: 'category', show: false, data: chartData.map((_, i) => String(i)) },
      yAxis: { type: 'value', show: false },
      tooltip: { trigger: 'axis' },
      series: [
        {
          type: 'bar',
          data: chartData,
          barWidth,
          itemStyle: { color, borderRadius: [2, 2, 0, 0] },
        },
      ],
    }),
    [barWidth, chartData, color],
  )

  const chartRef = useEcharts(option)

  return (
    <div className={`app-card relative overflow-hidden ${className}`} style={{ height: `${height}px`, ...style }}>
      <div className="mb-5 flex items-start justify-between px-5 pt-5">
        <div>
          <p className="m-0 text-2xl font-medium leading-tight text-gray-900">{value}</p>
          <p className="mt-1 text-sm text-gray-600">{label}</p>
        </div>
        <div
          className={`text-sm font-medium ${percentage > 0 ? 'text-green-500' : 'text-red-500'} ${isMiniChart ? 'absolute bottom-5' : ''}`}
        >
          {percentage > 0 ? '+' : ''}
          {percentage}%
        </div>
        {date ? <div className="absolute bottom-5 right-5 text-xs text-gray-600">{date}</div> : null}
      </div>
      <div
        className="absolute right-0 bottom-0 left-0 mx-auto"
        style={{
          height: `${chartHeight}px`,
          ...(isMiniChart && {
            top: '20px',
            right: '20px',
            bottom: 'auto',
            left: 'auto',
            width: '40%',
          }),
        }}
      >
        <div ref={chartRef} style={{ height: '100%', width: '100%' }} />
      </div>
    </div>
  )
}

export default BarChartCard
