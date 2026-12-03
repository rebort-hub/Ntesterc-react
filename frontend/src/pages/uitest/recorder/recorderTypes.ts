import type { ComponentType } from 'react'
import {
  IconAppWindow,
  IconBrandChrome,
  IconEye,
} from '@tabler/icons-react'
import type { StepRuntime } from '../utils/stepCatalog'

/** 录制模式 — 与编排器 stepCatalog runtime 对齐 */
export type RecorderMode = 'visual' | 'browser' | 'desktop'

export interface RecorderModeDef {
  key: RecorderMode
  label: string
  shortLabel: string
  icon: ComponentType<{ size?: number | string; stroke?: number }>
  /** 是否已接入录制能力 */
  implemented: boolean
  /** 对应编排步骤 runtime */
  orchestratorRuntime: StepRuntime
  description: string
  defaultSessionLabel: string
  contextFields: Array<'url' | 'object' | 'app'>
}

export const RECORDER_MODES: RecorderModeDef[] = [
  {
    key: 'visual',
    label: '视觉录制',
    shortLabel: '视觉',
    icon: IconEye,
    implemented: false,
    orchestratorRuntime: 'visual',
    description: '基于图像识别与 OCR 的客户端操作录制，步骤将映射为编排器「视觉操作类」。',
    defaultSessionLabel: '视觉录制会话',
    contextFields: ['url', 'object'],
  },
  {
    key: 'browser',
    label: '浏览器录制',
    shortLabel: '浏览器',
    icon: IconBrandChrome,
    implemented: true,
    orchestratorRuntime: 'web',
    description: 'Chrome 扩展实时推送，或 Playwright codegen 脚本导入，生成浏览器类编排步骤。',
    defaultSessionLabel: '浏览器录制会话',
    contextFields: ['url'],
  },
  {
    key: 'desktop',
    label: '桌面程序录制',
    shortLabel: '桌面',
    icon: IconAppWindow,
    implemented: false,
    orchestratorRuntime: 'desktop',
    description: 'Windows 桌面客户端控件录制，步骤将映射为编排器「桌面客户端类」。',
    defaultSessionLabel: '桌面程序录制会话',
    contextFields: ['app', 'object'],
  },
]

export const RECORDER_MODE_MAP = Object.fromEntries(
  RECORDER_MODES.map((m) => [m.key, m]),
) as Record<RecorderMode, RecorderModeDef>

export type RecorderToolbarAction =
  | 'start'
  | 'element'
  | 'param'
  | 'logs'
  | 'record-settings'
  | 'playback-settings'
  | 'plugin'
  | 'commands'
  | 'ai-commands'

export interface RecorderToolbarActionDef {
  key: RecorderToolbarAction
  label: string
  emphasis?: 'primary' | 'ai'
  implemented: boolean
  hint?: string
}

export const RECORDER_TOOLBAR_ACTIONS: RecorderToolbarActionDef[] = [
  { key: 'start', label: '开始执行', emphasis: 'primary', implemented: true, hint: '创建/继续当前模式录制会话' },
  { key: 'element', label: '对象库', implemented: true, hint: '管理页面元素与定位器' },
  { key: 'param', label: '参数化', implemented: true, hint: '项目变量与数据驱动' },
  { key: 'logs', label: '最近日志', implemented: true, hint: '查看执行中心最近记录' },
  { key: 'record-settings', label: '录制设置', implemented: true, hint: '步骤同步、截图与去重' },
  { key: 'playback-settings', label: '回放设置', implemented: true, hint: '调试回放速度与失败策略' },
  { key: 'plugin', label: '自动化插件', implemented: true, hint: '下载 CDP 等本地工具' },
  { key: 'commands', label: '指令', implemented: true, hint: '当前模式可用编排步骤预览' },
  { key: 'ai-commands', label: 'AI 指令', emphasis: 'ai', implemented: true, hint: 'AI 编排与生成' },
]

export function normalizeRecorderMode(value?: string | null): RecorderMode {
  if (value === 'visual' || value === 'desktop' || value === 'browser') return value
  return 'browser'
}

export function modeGuideSteps(mode: RecorderMode): string[] {
  if (mode === 'browser') {
    return [
      '三种采集：Chrome 扩展 / Playwright codegen / 服务端注入（Agent+CDP）',
      '服务端注入：选择在线 Agent 或远程 CDP，在页面操作后自动轮询同步',
      'Codegen：本地 npx playwright codegen，粘贴脚本导入（支持 hover/drag 等）',
      '步骤同步后可导入为用例，自动生成编排 flow_data',
    ]
  }
  if (mode === 'visual') {
    return [
      '视觉录制将对接图像模板与 OCR 引擎（预留）',
      '录制步骤映射为编排器 type 200+ 视觉操作类',
      '可先通过「指令」查看已预留的步骤定义',
      '接入后可在此创建视觉录制会话',
    ]
  }
  return [
    '桌面程序录制将对接 Windows UI Automation（预留）',
    '录制步骤映射为编排器 type 300+ 桌面客户端类',
    '可先通过「指令」查看已预留的步骤定义',
    '接入后可在此创建桌面录制会话',
  ]
}
