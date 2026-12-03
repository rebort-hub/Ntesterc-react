/**
 * 统一的 echarts 按需入口：禁止业务侧 `import * as echarts from 'echarts'`。
 * 图表组件在此注册一次，避免全量包进入构建图。
 */
import * as echarts from 'echarts/core'
import {
  BarChart,
  CandlestickChart,
  GaugeChart,
  LineChart,
  PieChart,
  RadarChart,
  ScatterChart,
} from 'echarts/charts'
import {
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  RadarComponent,
  TitleComponent,
  TooltipComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsCoreOption, EChartsType } from 'echarts/core'

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  RadarChart,
  ScatterChart,
  CandlestickChart,
  GaugeChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  RadarComponent,
  DataZoomComponent,
  TitleComponent,
  CanvasRenderer,
])

export { echarts }
export type { EChartsCoreOption, EChartsType }
