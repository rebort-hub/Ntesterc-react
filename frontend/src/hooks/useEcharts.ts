import { useEffect, useRef, useState } from 'react'
import { echarts, type EChartsCoreOption, type EChartsType } from '@/lib/echarts'

export type ChartThemeTokens = {
  isDark: boolean
  /** 图例、坐标轴主文字 */
  text: string
  /** 次要文字 */
  muted: string
  /** 坐标轴线 */
  axisLine: string
  /** 网格分割线 */
  splitLine: string
  /** tooltip 背景 */
  tooltipBg: string
  /** tooltip 边框 */
  tooltipBorder: string
}

/** 读取当前主题下的图表文字/轴线颜色，深色主题提亮以保证可读 */
export function getChartThemeTokens(): ChartThemeTokens {
  if (typeof document === 'undefined') {
    return {
      isDark: false,
      text: '#525252',
      muted: '#737373',
      axisLine: '#d4d4d4',
      splitLine: '#eeeeee',
      tooltipBg: '#ffffff',
      tooltipBorder: '#eeeeee',
    }
  }

  const root = document.documentElement
  const isDark = root.getAttribute('data-theme') === 'dark'
  const styles = getComputedStyle(root)
  const foreground = styles.getPropertyValue('--foreground').trim()
  const description = styles.getPropertyValue('--description').trim()
  const line = styles.getPropertyValue('--line').trim()
  const background = styles.getPropertyValue('--background').trim()

  if (isDark) {
    return {
      isDark: true,
      text: foreground || '#f5f5f5',
      muted: description || '#d4d4d4',
      axisLine: 'rgba(255,255,255,0.35)',
      splitLine: 'rgba(255,255,255,0.12)',
      tooltipBg: background || '#262626',
      tooltipBorder: line || '#404040',
    }
  }

  return {
    isDark: false,
    text: foreground || '#404040',
    muted: description || '#737373',
    axisLine: line || '#d4d4d4',
    splitLine: line || '#eeeeee',
    tooltipBg: background || '#ffffff',
    tooltipBorder: line || '#eeeeee',
  }
}

/** 订阅 data-theme 变化，驱动图表重绘 */
export function useChartThemeTokens() {
  const [tokens, setTokens] = useState(getChartThemeTokens)

  useEffect(() => {
    const sync = () => setTokens(getChartThemeTokens())
    sync()

    const observer = new MutationObserver((mutations) => {
      if (mutations.some((m) => m.attributeName === 'data-theme')) sync()
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    const onStorage = () => sync()
    window.addEventListener('storage', onStorage)

    return () => {
      observer.disconnect()
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  return tokens
}

function withAxisTheme(axis: Record<string, unknown> | undefined, theme: ChartThemeTokens) {
  if (!axis) return axis
  const axisLabel = (axis.axisLabel as Record<string, unknown> | undefined) || {}
  const axisLine = (axis.axisLine as Record<string, unknown> | undefined) || {}
  const axisTick = (axis.axisTick as Record<string, unknown> | undefined) || {}
  const splitLine = (axis.splitLine as Record<string, unknown> | undefined) || {}
  const nameTextStyle = (axis.nameTextStyle as Record<string, unknown> | undefined) || {}

  return {
    ...axis,
    axisLabel: {
      ...axisLabel,
      color: (axisLabel.color as string | undefined) || theme.muted,
      fontSize: (axisLabel.fontSize as number | undefined) || 12,
    },
    axisLine: {
      ...axisLine,
      lineStyle: {
        ...((axisLine.lineStyle as object) || {}),
        color: theme.axisLine,
      },
    },
    axisTick: {
      ...axisTick,
      lineStyle: {
        ...((axisTick.lineStyle as object) || {}),
        color: theme.axisLine,
      },
    },
    splitLine: {
      ...splitLine,
      lineStyle: {
        ...((splitLine.lineStyle as object) || {}),
        color: theme.splitLine,
      },
    },
    nameTextStyle: {
      ...nameTextStyle,
      color: (nameTextStyle.color as string | undefined) || theme.muted,
    },
  }
}

/** 把主题文字色合并进 option，避免各图表重复配置 */
export function applyChartTheme(option: EChartsCoreOption, theme = getChartThemeTokens()): EChartsCoreOption {
  const legend = option.legend
  const nextLegend = Array.isArray(legend)
    ? legend.map((item) => ({
        ...item,
        textStyle: {
          ...((item as { textStyle?: object }).textStyle || {}),
          color: theme.text,
          fontSize: 12,
        },
        pageTextStyle: { color: theme.muted },
        pageIconColor: theme.muted,
        pageIconInactiveColor: theme.splitLine,
      }))
    : legend
      ? {
          ...legend,
          textStyle: {
            ...((legend as { textStyle?: object }).textStyle || {}),
            color: theme.text,
            fontSize: 12,
          },
          pageTextStyle: { color: theme.muted },
          pageIconColor: theme.muted,
          pageIconInactiveColor: theme.splitLine,
        }
      : legend

  const tooltip = option.tooltip
  const nextTooltip = Array.isArray(tooltip)
    ? tooltip
    : tooltip
      ? {
          ...tooltip,
          backgroundColor: (tooltip as { backgroundColor?: string }).backgroundColor || theme.tooltipBg,
          borderColor: (tooltip as { borderColor?: string }).borderColor || theme.tooltipBorder,
          textStyle: {
            ...((tooltip as { textStyle?: object }).textStyle || {}),
            color: theme.text,
          },
        }
      : tooltip

  const xAxis = option.xAxis
  const yAxis = option.yAxis

  return {
    ...option,
    textStyle: {
      ...(option.textStyle || {}),
      color: theme.text,
    },
    legend: nextLegend,
    tooltip: nextTooltip,
    xAxis: Array.isArray(xAxis)
      ? xAxis.map((axis) => withAxisTheme(axis as Record<string, unknown>, theme))
      : withAxisTheme(xAxis as Record<string, unknown> | undefined, theme),
    yAxis: Array.isArray(yAxis)
      ? yAxis.map((axis) => withAxisTheme(axis as Record<string, unknown>, theme))
      : withAxisTheme(yAxis as Record<string, unknown> | undefined, theme),
  } as EChartsCoreOption
}

export function useEcharts(option: EChartsCoreOption | null, loading = false) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<EChartsType | null>(null)
  const theme = useChartThemeTokens()

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const chart = echarts.init(el)
    chartRef.current = chart

    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => chart.resize()) : null
    observer?.observe(el)

    return () => {
      window.removeEventListener('resize', onResize)
      observer?.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    if (loading) {
      chart.showLoading('default', {
        text: '加载中...',
        color: theme.isDark ? '#60a5fa' : '#1677ff',
        textColor: theme.text,
        maskColor: theme.isDark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.7)',
      })
      return
    }
    chart.hideLoading()
    if (option) chart.setOption(applyChartTheme(option, theme), true)
  }, [option, loading, theme])

  return containerRef
}

export const DEFAULT_CHART_COLORS = ['#1677ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#13c2c2', '#eb2f96']

export function legendConfig(show: boolean, position: 'top' | 'bottom' | 'left' | 'right' = 'bottom') {
  if (!show) return undefined
  const theme = getChartThemeTokens()
  const base = {
    type: 'scroll' as const,
    textStyle: { color: theme.text, fontSize: 12 },
    pageTextStyle: { color: theme.muted },
    pageIconColor: theme.muted,
    pageIconInactiveColor: theme.splitLine,
    itemGap: 10,
  }
  if (position === 'left' || position === 'right') {
    return { ...base, orient: 'vertical' as const, left: position === 'left' ? 0 : 'right', top: 'middle' }
  }
  return { ...base, top: position === 'top' ? 0 : 'bottom' }
}

/** 供图表 option 使用的坐标轴文字样式 */
export function axisLabelStyle(extra?: Record<string, unknown>) {
  const theme = getChartThemeTokens()
  return {
    color: theme.muted,
    fontSize: 12,
    ...extra,
  }
}

export default useEcharts
