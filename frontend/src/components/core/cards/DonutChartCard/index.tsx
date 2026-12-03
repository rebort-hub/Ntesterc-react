import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import { useEcharts } from '@/hooks/useEcharts'

interface DonutChartCardProps {
  value: number
  title: string
  percentage: number
  percentageLabel?: string
  currentValue?: string
  previousValue?: string
  height?: number
  color?: string
  radius?: [string, string]
  data: [number, number]
  className?: string
  style?: React.CSSProperties
}

function DonutChartCard({
  value,
  title,
  percentage,
  percentageLabel,
  currentValue,
  previousValue,
  height = 144,
  color = '#1677ff',
  radius = ['70%', '90%'],
  data,
  className = '',
  style,
}: DonutChartCardProps) {
  const formatNumber = (num: number) => num.toLocaleString()

  const option = useMemo<EChartsCoreOption>(
    () => ({
      series: [
        {
          type: 'pie',
          radius,
          center: ['50%', '50%'],
          label: { show: false },
          data: [
            { name: currentValue || 'Current', value: data[0], itemStyle: { color } },
            { name: previousValue || 'Previous', value: data[1], itemStyle: { color: '#e6e8f7' } },
          ],
        },
      ],
    }),
    [color, currentValue, data, previousValue, radius],
  )

  const chartRef = useEcharts(option)

  return (
    <div className={`app-card overflow-hidden ${className}`} style={{ height: `${height}px`, ...style }}>
      <div className="box-border flex h-full p-5 pr-2">
        <div className="flex h-full w-full items-start gap-5">
          <div className="flex h-full flex-1 flex-col justify-between">
            <div>
              <p className="m-0 text-xl font-medium leading-tight text-gray-900">{title}</p>
              <div className="mt-2.5">
                <p className="m-0 text-xl font-medium leading-tight text-gray-900">{formatNumber(value)}</p>
                <div className={`mt-1.5 text-xs font-medium ${percentage > 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {percentage > 0 ? '+' : ''}
                  {percentage}%
                  {percentageLabel ? <span> {percentageLabel}</span> : null}
                </div>
              </div>
            </div>
            <div className="mt-2 flex gap-4 text-xs text-gray-600">
              {currentValue ? (
                <div className="flex items-center">
                  <div className="mr-2 h-2 w-2 rounded-full bg-blue-500/100" />
                  {currentValue}
                </div>
              ) : null}
              {previousValue ? (
                <div className="flex items-center">
                  <div className="mr-2 h-2 w-2 rounded-full bg-gray-400" />
                  {previousValue}
                </div>
              ) : null}
            </div>
          </div>
          <div className="flex h-full max-w-[160px] flex-1 items-center justify-center">
            <div className="h-[120px] w-full">
              <div ref={chartRef} style={{ height: '100%', width: '100%' }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default DonutChartCard
