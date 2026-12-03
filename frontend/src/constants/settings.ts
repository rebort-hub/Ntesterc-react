interface Option {
  key?: string
  label: string
  preview?: string
  value?: string
  type?: string
  min?: number
  max?: number
  step?: number
  options?: Option[]
  mobileHide?: boolean
}

/** 系统主题色预设 */
export const SYSTEM_MAIN_COLORS: string[] = [
  '#5d87ff',
  '#b48df3',
  '#1677ff',
  '#60c041',
  '#38c0fc',
  '#fa8c16',
  '#eb2f96',
  '#000000',
  '#BC8F8F',
  '#FFD700',
  '#FFA500',
  '#FF0000',
  '#FF00FF',
  '#00FF00',
  '#00FFFF',
  '#0000FF',
]

/** 主题模式 */
export const THEME_MODES: Option[] = [
  { key: 'light', label: '浅色', preview: 'light' },
  { key: 'dark', label: '深色', preview: 'dark' },
  { key: 'system', label: '系统', preview: 'system' },
]

/** 菜单布局 */
export const MENU_LAYOUTS: Option[] = [
  { key: 'vertical', label: '垂直', preview: 'vertical' },
  { key: 'horizontal', label: '水平', preview: 'horizontal' },
  { key: 'mixed', label: '混合', preview: 'mixed' },
  { key: 'dual', label: '双列', preview: 'dual' },
]

/** 菜单风格 */
export const MENU_STYLES: Option[] = [
  { key: 'light', label: '亮色', preview: 'light' },
  { key: 'design', label: '设计', preview: 'design' },
  { key: 'dark', label: '暗色', preview: 'dark' },
]

/** 盒子样式 */
export const BOX_STYLES: Option[] = [
  { key: 'border', label: '边框' },
  { key: 'shadow', label: '阴影' },
]

/** 容器宽度 */
export const CONTAINER_WIDTHS: Option[] = [
  { key: 'full', label: '铺满' },
  { key: 'fixed', label: '定宽' },
]

/** 登录页分栏布局 */
export const LOGIN_PANEL_ALIGNS: Option[] = [
  { key: 'left', label: '居左' },
  { key: 'center', label: '居中' },
  { key: 'right', label: '居右' },
]

/** 标签页风格 */
export const TAB_STYLE_OPTIONS: Option[] = [
  { value: 'tab-default', label: '默认' },
  { value: 'tab-card', label: '卡片' },
  { value: 'tab-google', label: '谷歌' },
]

/** 页面切换动画 */
export const PAGE_TRANSITION_OPTIONS: Option[] = [
  { value: '', label: '无' },
  { value: 'fade', label: '淡入淡出' },
  { value: 'slide-left', label: '左侧滑入' },
  { value: 'slide-bottom', label: '下方滑入' },
  { value: 'slide-top', label: '上方滑入' },
]

/** 自定义圆角 */
export const CUSTOM_RADIUS_OPTIONS: Option[] = [
  { value: '0', label: '0' },
  { value: '0.25', label: '0.25' },
  { value: '0.5', label: '0.5' },
  { value: '0.75', label: '0.75' },
  { value: '1', label: '1' },
]

/** 组件尺寸 */
export const COMPONENT_SIZE_OPTIONS: Option[] = [
  { value: 'small', label: '小型' },
  { value: 'middle', label: '默认' },
  { value: 'large', label: '大型' },
]

/** 基础设置项 */
export const BASIC_SETTINGS: Option[] = [
  { key: 'showWorkTab', label: '显示工作标签页', type: 'switch' },
  { key: 'uniqueOpened', label: '菜单手风琴模式', type: 'switch' },
  { key: 'showMenuButton', label: '显示折叠侧边栏按钮', type: 'switch' },
  { key: 'showFastEnter', label: '显示快速入口', type: 'switch' },
  { key: 'showRefreshButton', label: '显示重载页面按钮', type: 'switch' },
  { key: 'showCrumbs', label: '显示全局面包屑导航', type: 'switch', mobileHide: true },
  { key: 'showLanguage', label: '显示多语言选择', type: 'switch' },
  { key: 'showMenuSearch', label: '显示全局菜单搜索', type: 'switch', mobileHide: true },
  { key: 'showFullscreen', label: '显示全屏切换', type: 'switch', mobileHide: true },
  { key: 'showSizeSelect', label: '显示组件尺寸切换', type: 'switch', mobileHide: true },
  { key: 'showNotification', label: '显示通知入口', type: 'switch', mobileHide: true },
  { key: 'showNprogress', label: '显示顶部进度条', type: 'switch' },
  { key: 'colorWeak', label: '色弱模式', type: 'switch' },
  { key: 'watermarkVisible', label: '全局水印', type: 'switch' },
  { key: 'showAppLogo', label: '显示应用 Logo 与系统标题', type: 'switch' },
  { key: 'showGuide', label: '登录后开启新手引导', type: 'switch' },
  { key: 'grayMode', label: '灰色模式', type: 'switch' },
  { key: 'aiEnabled', label: '启用 AI 助手入口', type: 'switch' },
  {
    key: 'menuOpenWidth',
    label: '菜单宽度',
    type: 'input-number',
    min: 180,
    max: 320,
    step: 10,
  },
  {
    key: 'tabStyle',
    label: '标签页风格',
    type: 'select',
    options: TAB_STYLE_OPTIONS,
  },
  {
    key: 'pageTransition',
    label: '页面切换动画',
    type: 'select',
    options: PAGE_TRANSITION_OPTIONS,
  },
  {
    key: 'customRadius',
    label: '自定义圆角',
    type: 'select',
    options: CUSTOM_RADIUS_OPTIONS,
  },
]
