

export type StepRuntime = 'web' | 'desktop' | 'visual' | 'network' | 'excel' | 'common'

export interface StepCatalogItem {
  name: string
  type: number
  runtime: StepRuntime
  implemented: boolean
  label?: string
  pcAction?: string
}

export interface StepCatalogCategory {
  key: string
  label: string
  items: StepCatalogItem[]
}

const coreWeb: StepCatalogItem[] = [
  { name: '打开网址', type: 0, runtime: 'web', implemented: true },
  { name: '点击元素', type: 1, runtime: 'web', implemented: true },
  { name: '双击', type: 2, runtime: 'web', implemented: true },
  { name: '长按', type: 3, runtime: 'web', implemented: true },
  { name: '拖拽', type: 4, runtime: 'web', implemented: true },
  { name: '输入文本', type: 5, runtime: 'web', implemented: true },
  { name: '追加输入', type: 6, runtime: 'web', implemented: true },
  { name: '清空文本', type: 7, runtime: 'web', implemented: true },
  { name: '向上滑动', type: 8, runtime: 'web', implemented: true },
  { name: '向左滑动', type: 9, runtime: 'web', implemented: true },
  { name: 'IF条件', type: 10, runtime: 'common', implemented: true },
  { name: 'ForEach循环', type: 11, runtime: 'common', implemented: true },
  { name: '等待时间', type: 12, runtime: 'web', implemented: true },
  { name: '新窗口', type: 13, runtime: 'web', implemented: true },
  { name: '切换上一页', type: 14, runtime: 'web', implemented: true },
  { name: '切换下一页', type: 15, runtime: 'web', implemented: true },
  { name: '右键点击', type: 16, runtime: 'web', implemented: true },
  { name: '执行JS', type: 17, runtime: 'web', implemented: true },
  { name: '上传文件', type: 18, runtime: 'web', implemented: true },
  { name: 'AI操作', type: 19, runtime: 'web', implemented: false },
  { name: '刷新页面', type: 20, runtime: 'web', implemented: true },
  { name: '关闭页面', type: 21, runtime: 'web', implemented: true },
  { name: '断言元素存在', type: 1, runtime: 'web', implemented: true },
  { name: '断言元素不可见', type: 1, runtime: 'web', implemented: true },
  { name: '断言文本包含', type: 1, runtime: 'web', implemented: true },
]

export const STEP_CATALOG: StepCatalogCategory[] = [
  {
    key: 'browser',
    label: '浏览器类',
    items: [
      ...coreWeb,
      { name: 'xpath查找', type: 100, runtime: 'web', implemented: true },
      { name: '下拉框选择', type: 101, runtime: 'web', implemented: true },
      { name: '选中状态', type: 102, runtime: 'web', implemented: true },
      { name: '判断存在', type: 103, runtime: 'web', implemented: true },
      { name: '弹出框', type: 104, runtime: 'web', implemented: false },
      { name: '网页表格', type: 105, runtime: 'web', implemented: false },
      { name: '复用标签页', type: 106, runtime: 'web', implemented: false },
      { name: '验证码操作', type: 107, runtime: 'web', implemented: false },
      { name: '获取控件内容', type: 108, runtime: 'web', implemented: true },
      { name: '是否被选择', type: 109, runtime: 'web', implemented: true },
      { name: '属性校验', type: 110, runtime: 'web', implemented: false },
      { name: '获取属性值', type: 111, runtime: 'web', implemented: true },
      { name: '鼠标移动', type: 112, runtime: 'web', implemented: false },
      { name: 'xpath操作', type: 113, runtime: 'web', implemented: true },
      { name: '设置浏览器参数', type: 114, runtime: 'web', implemented: false },
      { name: '获取当前URL', type: 116, runtime: 'web', implemented: true },
      { name: 'Frame切换', type: 117, runtime: 'web', implemented: true },
      { name: '退出Frame', type: 118, runtime: 'web', implemented: true },
      { name: '截图', type: 119, runtime: 'web', implemented: true },
    ],
  },
  {
    key: 'visual',
    label: '视觉操作类',
    items: [
      { name: '点击(V)', type: 200, runtime: 'visual', implemented: false },
      { name: '赋值(V)', type: 201, runtime: 'visual', implemented: false },
      { name: '下拉列表', type: 202, runtime: 'visual', implemented: false },
      { name: '表格操作', type: 203, runtime: 'visual', implemented: false },
      { name: '获取字符', type: 204, runtime: 'visual', implemented: false },
      { name: '全屏判断文字是否存在', type: 205, runtime: 'visual', implemented: false },
      { name: '等待字符', type: 206, runtime: 'visual', implemented: false },
      { name: '全屏等待', type: 207, runtime: 'visual', implemented: false },
      { name: '获取屏幕分辨率', type: 208, runtime: 'visual', implemented: false },
      { name: '窗体判断', type: 209, runtime: 'visual', implemented: false },
      { name: 'Action开始', type: 210, runtime: 'visual', implemented: false },
      { name: '调用Action', type: 211, runtime: 'visual', implemented: false },
      { name: '获取窗口标题', type: 212, runtime: 'visual', implemented: false },
      { name: '图片表格识别', type: 213, runtime: 'visual', implemented: false },
    ],
  },
  {
    key: 'desktop',
    label: '桌面应用程序类',
    items: [
      { name: '点击(W)', type: 300, runtime: 'desktop', implemented: false },
      { name: '赋值(W)', type: 301, runtime: 'desktop', implemented: false },
      { name: '选择', type: 302, runtime: 'desktop', implemented: false },
      { name: '校验消息框', type: 303, runtime: 'desktop', implemented: false },
      { name: '命令间隔', type: 304, runtime: 'desktop', implemented: false },
      { name: '获取命令间隔', type: 305, runtime: 'desktop', implemented: false },
      { name: '设置状态', type: 306, runtime: 'desktop', implemented: false },
      { name: '节点处理', type: 307, runtime: 'desktop', implemented: false },
      { name: '鼠标拖拉', type: 308, runtime: 'desktop', implemented: false },
      { name: '获取文本', type: 309, runtime: 'desktop', implemented: false },
      { name: '获取属性值(W)', type: 310, runtime: 'desktop', implemented: false },
      { name: '判断存在(W)', type: 311, runtime: 'desktop', implemented: false },
      { name: 'pc_launch', label: '启动应用', type: 312, runtime: 'desktop', implemented: false, pcAction: 'launch' },
      { name: 'pc_tap', label: '点击', type: 313, runtime: 'desktop', implemented: false, pcAction: 'tap' },
      { name: 'pc_input', label: '输入文本', type: 314, runtime: 'desktop', implemented: false, pcAction: 'input' },
      { name: 'pc_select_text', label: '选择文本', type: 315, runtime: 'desktop', implemented: false, pcAction: 'select_text' },
      { name: 'pc_key', label: '发送按键', type: 316, runtime: 'desktop', implemented: false, pcAction: 'key' },
      { name: 'pc_menu_select', label: '选择菜单', type: 317, runtime: 'desktop', implemented: false, pcAction: 'menu_select' },
      { name: 'pc_assert', label: '断言', type: 318, runtime: 'desktop', implemented: false, pcAction: 'assert' },
      { name: 'pc_wait', label: '等待', type: 319, runtime: 'desktop', implemented: false, pcAction: 'wait' },
      { name: 'pc_screenshot', label: '截图', type: 320, runtime: 'desktop', implemented: false, pcAction: 'screenshot' },
      { name: 'pc_maximize', label: '最大化', type: 321, runtime: 'desktop', implemented: false, pcAction: 'maximize' },
      { name: 'pc_minimize', label: '最小化', type: 322, runtime: 'desktop', implemented: false, pcAction: 'minimize' },
      { name: 'pc_restore', label: '还原窗口', type: 323, runtime: 'desktop', implemented: false, pcAction: 'restore' },
      { name: 'pc_scroll', label: '滚动', type: 324, runtime: 'desktop', implemented: false, pcAction: 'scroll' },
      { name: 'pc_close', label: '关闭窗口', type: 325, runtime: 'desktop', implemented: false, pcAction: 'close' },
      { name: '启动应用', type: 902, runtime: 'desktop', implemented: false },
      { name: '激活窗口', type: 910, runtime: 'desktop', implemented: false },
    ],
  },
  {
    key: 'condition',
    label: '条件判断类',
    items: [
      { name: '如果', type: 400, runtime: 'common', implemented: true },
      { name: '又如果', type: 401, runtime: 'common', implemented: false },
      { name: '否则', type: 402, runtime: 'common', implemented: false },
      { name: '判断结束', type: 403, runtime: 'common', implemented: false },
      { name: '如果(多条件)', type: 404, runtime: 'common', implemented: false },
      { name: '又如果(多条件)', type: 405, runtime: 'common', implemented: false },
    ],
  },
  {
    key: 'loop',
    label: '循环类',
    items: [
      { name: '开始循环', type: 500, runtime: 'common', implemented: true },
      { name: '循环结束', type: 501, runtime: 'common', implemented: false },
      { name: '跳出当前循环', type: 502, runtime: 'common', implemented: false },
      { name: '跳出循环', type: 503, runtime: 'common', implemented: false },
      { name: '字符串数组循环', type: 504, runtime: 'common', implemented: false },
    ],
  },
  {
    key: 'exception',
    label: '异常处理类',
    items: [
      { name: '开始捕获异常', type: 600, runtime: 'common', implemented: false },
      { name: '捕获异常', type: 601, runtime: 'common', implemented: false },
      { name: '抛出异常', type: 602, runtime: 'common', implemented: false },
      { name: '结束捕获异常', type: 603, runtime: 'common', implemented: false },
      { name: '最终', type: 604, runtime: 'common', implemented: false },
    ],
  },
  {
    key: 'verify',
    label: '检验类',
    items: [
      { name: '校验数据库', type: 700, runtime: 'common', implemented: false },
      { name: '校验文本文件', type: 701, runtime: 'common', implemented: false },
      { name: '校验文件', type: 702, runtime: 'common', implemented: false },
      { name: '校验图片', type: 703, runtime: 'common', implemented: false },
    ],
  },
  {
    key: 'getinfo',
    label: '获取信息类',
    items: [
      { name: '获取值', type: 800, runtime: 'common', implemented: false },
      { name: '获取文本', type: 801, runtime: 'common', implemented: false },
      { name: '查询数据库', type: 802, runtime: 'common', implemented: false },
    ],
  },
  {
    key: 'excel',
    label: 'Excel表格类',
    items: [
      { name: '获取Excel数据', type: 1000, runtime: 'excel', implemented: false },
      { name: '写入Excel数据', type: 1001, runtime: 'excel', implemented: false },
      { name: '打开/新建Excel', type: 1002, runtime: 'excel', implemented: false },
      { name: '关闭Excel', type: 1003, runtime: 'excel', implemented: false },
      { name: '读取Excel总行数', type: 1004, runtime: 'excel', implemented: false },
      { name: '删除Excel行', type: 1005, runtime: 'excel', implemented: false },
      { name: '删除重复行', type: 1006, runtime: 'excel', implemented: false },
      { name: '校验Excel', type: 1007, runtime: 'excel', implemented: false },
    ],
  },
  {
    key: 'network',
    label: '网络类型',
    items: [
      { name: 'Http请求', type: 1100, runtime: 'network', implemented: true },
      { name: '发送邮件', type: 1101, runtime: 'network', implemented: false },
      { name: '获取邮件', type: 1102, runtime: 'network', implemented: false },
      { name: '发送钉钉', type: 1103, runtime: 'network', implemented: false },
    ],
  },
  {
    key: 'other',
    label: '其他类型',
    items: [
      { name: '执行类型切换', type: 900, runtime: 'common', implemented: false },
      { name: '修改数据库', type: 901, runtime: 'common', implemented: false },
      { name: '启动应用', type: 902, runtime: 'desktop', implemented: false },
      { name: '导入脚本', type: 903, runtime: 'common', implemented: false },
      { name: '导入包', type: 904, runtime: 'common', implemented: false },
      { name: '变量', type: 905, runtime: 'common', implemented: false },
      { name: '数值传递', type: 906, runtime: 'common', implemented: false },
      { name: '打印', type: 907, runtime: 'common', implemented: false },
      { name: '模拟键盘点击', type: 908, runtime: 'desktop', implemented: false },
      { name: '模拟键盘输入', type: 909, runtime: 'desktop', implemented: false },
      { name: '激活窗口', type: 910, runtime: 'desktop', implemented: false },
      { name: '操作鼠标', type: 911, runtime: 'desktop', implemented: false },
      { name: '赋值', type: 912, runtime: 'common', implemented: false },
      { name: '判定流程是否存在', type: 913, runtime: 'common', implemented: false },
      { name: '调用流程脚本', type: 914, runtime: 'common', implemented: false },
      { name: '退出流程执行', type: 915, runtime: 'common', implemented: false },
      { name: '根据jsonPath取值', type: 916, runtime: 'common', implemented: false },
      { name: '修改对象属性', type: 917, runtime: 'common', implemented: false },
    ],
  },
  {
    key: 'custom',
    label: '自定义函数类',
    items: [
      { name: '调用自定义函数', type: 1200, runtime: 'common', implemented: false },
      { name: '调用公共函数', type: 1201, runtime: 'common', implemented: false },
    ],
  },
]

/** @deprecated 使用 STEP_CATALOG */
export const STEP_PALETTE = STEP_CATALOG.map((cat) => ({
  group: cat.label,
  items: cat.items.map((item) => item.name),
}))

function buildMaps() {
  const componentTypeMap: Record<string, number> = {
    打开页面: 0,
    '点击(B)': 1,
    '赋值(B)': 5,
    向下滑动: 8,
    向右滑动: 9,
    While循环: 11,
    睡眠: 12,
    关闭标签页: 21,
    断言元素可见: 1,
    IF条件: 10,
    ForEach循环: 11,
  }
  const typeToComponent: Record<number, string> = {}
  for (const cat of STEP_CATALOG) {
    for (const item of cat.items) {
      componentTypeMap[item.name] = item.type
      if (!typeToComponent[item.type]) typeToComponent[item.type] = item.name
    }
  }
  return { componentTypeMap, typeToComponent }
}

const { componentTypeMap, typeToComponent } = buildMaps()

export const COMPONENT_TYPE_MAP = componentTypeMap
export const TYPE_TO_COMPONENT = typeToComponent

export const STEP_DEF_BY_NAME: Record<string, StepCatalogItem> = {}
for (const cat of STEP_CATALOG) {
  for (const item of cat.items) {
    STEP_DEF_BY_NAME[item.name] = item
  }
}

export function stepCatalogLabel(item: StepCatalogItem): string {
  return item.label?.trim() || item.name
}

export function runtimeLabel(runtime: StepRuntime): string {
  const map: Record<StepRuntime, string> = {
    web: '浏览器',
    desktop: '桌面客户端',
    visual: '视觉识别',
    network: '网络',
    excel: 'Excel',
    common: '通用',
  }
  return map[runtime] ?? runtime
}
