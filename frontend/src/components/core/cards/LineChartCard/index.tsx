import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import { useEcharts } from '@/hooks/useEcharts'

interface LineChartCardProps {
  value: number
  label: string
  percentage: number
  date?: string
  height?: number
  color?: string
  showAreaColor?: boolean
  chartData: number[]
  isMiniChart?: boolean
  className?: string
  style?: React.CSSProperties
}

function LineChartCard({
  value,
  label,
  percentage,
  date,
  height = 176,
  color = '#1677ff',
  showAreaColor = false,
  chartData,
  isMiniChart = false,
  className = '',
  style,
}: LineChartCardProps) {
  const chartHeight = isMiniChart ? 60 : height - 80

  const option = useMemo<EChartsCoreOption>(
    () => ({
      grid: { left: 0, right: 0, top: 8, bottom: 0 },
      xAxis: { type: 'category', show: false, data: chartData.map((_, i) => String(i)) },
      yAxis: { type: 'value', show: false },
      tooltip: { trigger: 'axis' },
      series: [
        {
          type: 'line',
          data: chartData,
          smooth: true,
          symbol: 'none',
          lineStyle: { width: 3, color },
          itemStyle: { color },
          areaStyle: showAreaColor ? { color, opacity: 0.2 } : undefined,
        },
      ],
    }),
    [chartData, color, showAreaColor],
  )

  const chartRef = useEcharts(option)

  return (
    <div className={`app-card relative overflow-hidden ${className}`} style={{ height: `${height}px`, ...style }}>
      <div className="mb-2.5 flex items-start justify-between p-5">
        <div>
          <p className="text-2xl font-medium leading-none">{value}</p>
          <p className="mt-1 text-sm text-gray-500">{label}</p>
        </div>
        <div
          className={`text-sm font-medium ${percentage > 0 ? 'text-green-500' : 'text-red-500'} ${isMiniChart ? 'absolute bottom-5' : ''}`}
        >
          {percentage > 0 ? '+' : ''}
          {percentage}%
        </div>
        {date ? <div className="absolute right-5 bottom-5 text-xs text-gray-500">{date}</div> : null}
      </div>
      <div
        className="absolute right-0 bottom-0 left-0 box-border w-full"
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

export default LineChartCard
