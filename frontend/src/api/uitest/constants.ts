/** UI 自动化插件*/
export const UI_AUTOMATION_BASE = '/uitest'

export const UI_AUTOMATION_LIST_PAGE_SIZE = 100

export const UI_BROWSERS = [
  { label: 'Chromium', value: 'chromium' },
  { label: 'Firefox', value: 'firefox' },
  { label: 'WebKit', value: 'webkit' },
] as const

export const UI_ELEMENT_TYPES = [
  { label: '输入框', value: 'input' },
  { label: '按钮', value: 'button' },
  { label: '复选框', value: 'checkbox' },
  { label: '链接', value: 'link' },
  { label: '下拉框', value: 'select' },
  { label: '其他', value: 'other' },
] as const

export const UI_LOCATOR_STRATEGIES = [
  { label: 'CSS', value: 'css' },
  { label: 'XPath', value: 'xpath' },
  { label: 'ID', value: 'id' },
  { label: 'Text', value: 'text' },
  { label: 'Role', value: 'role' },
  { label: 'Placeholder', value: 'placeholder' },
  { label: 'Label', value: 'label' },
] as const

export const UI_ELEMENT_STATUS = [
  { label: '启用', value: 'enabled' },
  { label: '禁用', value: 'disabled' },
] as const

export const UI_CASE_PRIORITIES = [
  { label: 'P0', value: 'P0' },
  { label: 'P1', value: 'P1' },
  { label: 'P2', value: 'P2' },
] as const

export const UI_CASE_PUBLISH_STATUS = [
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'active' },
  { label: '归档', value: 'archived' },
] as const


export const UI_CASE_STATUS = UI_CASE_PUBLISH_STATUS

export const UI_AGENT_STATUS = [
  { label: '离线', value: 'offline' },
  { label: '在线', value: 'online' },
  { label: '忙碌', value: 'busy' },
] as const

export const UI_JOB_STATUS = [
  { label: '待执行', value: 'pending' },
  { label: '执行中', value: 'running' },
  { label: '通过', value: 'passed' },
  { label: '失败', value: 'failed' },
  { label: '已取消', value: 'cancelled' },
] as const

export const UI_REPORT_TYPE = [
  { label: '任务报告', value: 'job' },
] as const
