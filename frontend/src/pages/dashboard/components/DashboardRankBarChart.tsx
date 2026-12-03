import HBarChart from '@/components/core/charts/HBarChart'

interface DashboardRankBarChartProps {
  items: { name: string; value: number }[]
  loading?: boolean
  height?: string
  maxItems?: number
  labelMaxLen?: number
  gridLeft?: number
}

function truncateLabel(name: string, maxLen: number) {
  return name.length > maxLen ? `${name.slice(0, maxLen)}…` : name
}

function calcGridLeft(items: { name: string }[], labelMaxLen: number) {
  const longest = items.reduce((max, item) => Math.max(max, truncateLabel(item.name, labelMaxLen).length), 0)
  return Math.min(180, Math.max(72, longest * 9))
}

function DashboardRankBarChart({
  items,
  loading = false,
  height = '260px',
  maxItems = 10,
  labelMaxLen = 14,
  gridLeft,
}: DashboardRankBarChartProps) {
  const visibleItems = items.slice(0, maxItems)
  const labels = visibleItems.map((item) => truncateLabel(item.name, labelMaxLen))
  const values = visibleItems.map((item) => item.value)

  return (
    <HBarChart
      height={height}
      data={values}
      xAxisData={labels}
      loading={loading}
      barWidth={14}
      showSplitLine
      gridLeft={gridLeft ?? calcGridLeft(visibleItems, labelMaxLen)}
    />
  )
}

export default DashboardRankBarChart
