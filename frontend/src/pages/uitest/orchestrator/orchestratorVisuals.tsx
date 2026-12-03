import {
  IconApi,
  IconAppWindow,
  IconBolt,
  IconBrandChrome,
  IconClick,
  IconCode,
  IconEye,
  IconFileSpreadsheet,
  IconForms,
  IconFunction,
  IconGitBranch,
  IconHandClick,
  IconKeyboard,
  IconLink,
  IconLogicAnd,
  IconMouse,
  IconPlayerPlay,
  IconRefresh,
  IconRepeat,
  IconShieldCheck,
  IconTable,
  IconUpload,
  IconWorld,
} from '@tabler/icons-react'
import type { ComponentType } from 'react'
import { STEP_CATALOG, STEP_DEF_BY_NAME, type StepRuntime } from '../utils/stepCatalog'

export interface CategoryVisual {
  key: string
  label: string
  icon: ComponentType<{ size?: number | string; stroke?: number }>
}

const CATEGORY_VISUALS: Record<string, CategoryVisual> = {
  browser: { key: 'browser', label: '浏览器', icon: IconBrandChrome },
  visual: { key: 'visual', label: '视觉', icon: IconEye },
  desktop: { key: 'desktop', label: '桌面', icon: IconAppWindow },
  condition: { key: 'condition', label: '条件', icon: IconLogicAnd },
  loop: { key: 'loop', label: '循环', icon: IconRepeat },
  exception: { key: 'exception', label: '异常', icon: IconShieldCheck },
  verify: { key: 'verify', label: '检验', icon: IconShieldCheck },
  getinfo: { key: 'getinfo', label: '获取', icon: IconForms },
  excel: { key: 'excel', label: 'Excel', icon: IconFileSpreadsheet },
  network: { key: 'network', label: '网络', icon: IconApi },
  other: { key: 'other', label: '其他', icon: IconBolt },
  custom: { key: 'custom', label: '函数', icon: IconFunction },
}

const NAME_TO_CATEGORY: Record<string, string> = {}
for (const cat of STEP_CATALOG) {
  for (const item of cat.items) {
    NAME_TO_CATEGORY[item.name] = cat.key
  }
}

const RUNTIME_FALLBACK: Record<StepRuntime, string> = {
  web: 'browser',
  desktop: 'desktop',
  visual: 'visual',
  network: 'network',
  excel: 'excel',
  common: 'other',
}

export function getCategoryVisual(categoryKey: string): CategoryVisual {
  return CATEGORY_VISUALS[categoryKey] ?? CATEGORY_VISUALS.other
}

export function getStepCategoryKey(component: string, type?: number): string {
  if (NAME_TO_CATEGORY[component]) return NAME_TO_CATEGORY[component]
  const def = STEP_DEF_BY_NAME[component]
  if (def) return RUNTIME_FALLBACK[def.runtime]
  if (type === 0 || type === 13) return 'browser'
  if (type === 10 || type === 400 || type === 404) return 'condition'
  if (type === 11 || type === 500) return 'loop'
  if (type === 17) return 'other'
  if (type === 19) return 'other'
  if (type != null && type >= 200 && type < 300) return 'visual'
  if (type != null && type >= 300 && type < 400) return 'desktop'
  if (type != null && type >= 1100) return 'network'
  return 'browser'
}

export function getStepVisual(component: string, type?: number) {
  const categoryKey = getStepCategoryKey(component, type)
  const category = getCategoryVisual(categoryKey)
  const icon = pickStepIcon(component, type)
  return { categoryKey, category, icon }
}

function pickStepIcon(component: string, type?: number) {
  const name = component
  if (name.includes('打开') || name.includes('网址') || type === 0) return IconWorld
  if (name.includes('点击') || type === 1 || type === 16) return IconClick
  if (name.includes('输入') || name.includes('赋值') || type === 5 || type === 6) return IconKeyboard
  if (name.includes('IF') || name.includes('如果') || type === 10 || type === 400) return IconLogicAnd
  if (name.includes('循环') || name.includes('ForEach') || type === 11 || type === 500) return IconRepeat
  if (name.includes('等待') || name.includes('睡眠') || type === 12) return IconPlayerPlay
  if (name.includes('刷新') || type === 20) return IconRefresh
  if (name.includes('上传') || type === 18) return IconUpload
  if (name.includes('拖拽') || name.includes('滑动') || type === 4 || type === 8 || type === 9) return IconHandClick
  if (name.includes('JS') || name.includes('脚本') || type === 17) return IconCode
  if (name.includes('断言') || name.includes('校验') || name.includes('判断')) return IconShieldCheck
  if (name.includes('Http') || name.includes('请求') || type === 1100) return IconApi
  if (name.includes('表格') || name.includes('Excel')) return IconTable
  if (name.includes('窗口') || name.includes('Frame') || type === 13) return IconAppWindow
  if (name.includes('URL') || type === 116) return IconLink
  if (name.includes('鼠标') || type === 112) return IconMouse
  if (name.includes('分支') || type === 14 || type === 15) return IconGitBranch
  return getCategoryVisual(getStepCategoryKey(component, type)).icon
}

export { CATEGORY_VISUALS }
