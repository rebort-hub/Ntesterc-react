import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import { useEcharts } from '@/hooks/useEcharts'

interface KLineData {
  time: string
  open: number
  close: number
  low: number
  high: number
}

interface KLineChartProps {
  height?: string
  loading?: boolean
  data: KLineData[]
  showDataZoom?: boolean
  dataZoomStart?: number
  dataZoomEnd?: number
  className?: string
  style?: React.CSSProperties
}

function KLineChart({
  height = '400px',
  loading = false,
  data,
  showDataZoom = true,
  dataZoomStart = 0,
  dataZoomEnd = 100,
  className = '',
  style,
}: KLineChartProps) {
  const option = useMemo<EChartsCoreOption>(
    () => ({
      tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
      grid: { left: 50, right: 20, top: 20, bottom: showDataZoom ? 60 : 30 },
      xAxis: {
        type: 'category',
        data: data.map((item) => item.time),
        boundaryGap: true,
      },
      yAxis: { type: 'value', scale: true },
      dataZoom: showDataZoom
        ? [
            { type: 'inside', start: dataZoomStart, end: dataZoomEnd },
            { type: 'slider', start: dataZoomStart, end: dataZoomEnd },
          ]
        : undefined,
      series: [
        {
          type: 'candlestick',
          data: data.map((item) => [item.open, item.close, item.low, item.high]),
          itemStyle: {
            color: '#ef4444',
            color0: '#22c55e',
            borderColor: '#ef4444',
            borderColor0: '#22c55e',
          },
        },
      ],
    }),
    [data, dataZoomEnd, dataZoomStart, showDataZoom],
  )

  const chartRef = useEcharts(option, loading)

  return <div ref={chartRef} className={className} style={{ height, width: '100%', ...style }} />
}

export default KLineChart
