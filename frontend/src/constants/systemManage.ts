interface Option {
  label: string
  value: string | boolean
}

/** 系统管理通用状态 */
export const SYSTEM_STATUS_OPTIONS: Option[] = [
  { label: '启用', value: '0' },
  { label: '停用', value: '1' },
]

export const SYSTEM_YES_NO_OPTIONS: Option[] = [
  { label: '是', value: true },
  { label: '否', value: false },
]

export const LOG_TYPE_OPTIONS: Option[] = [
  { label: '操作日志', value: 'operation' },
  { label: '登录日志', value: 'login' },
]

export const NOTICE_TYPE_OPTIONS: Option[] = [
  { label: '通知', value: '1' },
  { label: '公告', value: '2' },
]

export const GENDER_OPTIONS: Option[] = [
  { label: '男', value: '1' },
  { label: '女', value: '2' },
  { label: '未知', value: '0' },
]
