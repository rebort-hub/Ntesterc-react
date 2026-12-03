/** 全局参数扩展元数据（分组、类型、引用统计等，与 global-bundle.variables 的 key/value 合并） */

export type GlobalParamCategory = 'system' | 'business'
export type GlobalParamType = 'string' | 'number' | 'boolean' | 'json' | 'secret'
export type GlobalParamGroupKey =
  | 'sys-basic'
  | 'sys-auth'
  | 'biz-user'
  | 'biz-order'
  | 'biz-product'
  | 'biz-pay'
  | 'biz-marketing'
  | 'uncategorized'

export interface GlobalParamMeta {
  name: string
  groupKey: GlobalParamGroupKey
  category: GlobalParamCategory
  type: GlobalParamType
  description: string
  refCount: number
  sensitive: boolean
  updatedAt: string
}

export interface GlobalParamChangeRecord {
  id: string
  time: string
  action: string
  detail: string
  operator: string
}

export interface GlobalParamDraftStore {
  metaByKey: Record<string, GlobalParamMeta>
  changeLog: GlobalParamChangeRecord[]
}

export const GLOBAL_PARAM_GROUPS: {
  key: GlobalParamGroupKey
  label: string
  category: GlobalParamCategory
  parent?: 'system' | 'business'
}[] = [
  { key: 'sys-basic', label: '基础配置', category: 'system', parent: 'system' },
  { key: 'sys-auth', label: '认证信息', category: 'system', parent: 'system' },
  { key: 'biz-user', label: '用户相关', category: 'business', parent: 'business' },
  { key: 'biz-order', label: '订单相关', category: 'business', parent: 'business' },
  { key: 'biz-product', label: '商品相关', category: 'business', parent: 'business' },
  { key: 'biz-pay', label: '支付相关', category: 'business', parent: 'business' },
  { key: 'biz-marketing', label: '营销相关', category: 'business', parent: 'business' },
  { key: 'uncategorized', label: '未分组', category: 'business' },
]

export function groupLabel(key: GlobalParamGroupKey) {
  return GLOBAL_PARAM_GROUPS.find((g) => g.key === key)?.label || key
}

export function defaultMetaForKey(key: string, value?: string): GlobalParamMeta {
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19)
  const k = key.trim()
  const lower = k.toLowerCase()
  let groupKey: GlobalParamGroupKey = 'uncategorized'
  let category: GlobalParamCategory = 'business'
  let type: GlobalParamType = 'string'
  let sensitive = false

  if (['baseurl', 'timeout', 'retry', 'locale'].some((x) => lower.includes(x))) {
    groupKey = 'sys-basic'
    category = 'system'
  } else if (['secret', 'token', 'auth', 'password', 'key'].some((x) => lower.includes(x))) {
    groupKey = 'sys-auth'
    category = 'system'
    if (lower.includes('secret') || lower.includes('password')) {
      type = 'secret'
      sensitive = true
    }
  } else if (lower.includes('user') || lower.includes('login')) groupKey = 'biz-user'
  else if (lower.includes('order')) groupKey = 'biz-order'
  else if (lower.includes('product') || lower.includes('sku')) groupKey = 'biz-product'
  else if (lower.includes('pay')) groupKey = 'biz-pay'
  else if (lower.includes('market') || lower.includes('coupon')) groupKey = 'biz-marketing'

  if (
    value != null &&
    value !== '' &&
    !Number.isNaN(Number(value)) &&
    /^-?\d+(\.\d+)?$/.test(String(value).trim())
  ) {
    type = 'number'
  }
  if (String(value || '').startsWith('{') || String(value || '').startsWith('[')) type = 'json'

  return {
    name: k,
    groupKey,
    category,
    type,
    description: '',
    refCount: 0,
    sensitive,
    updatedAt: now,
  }
}

export function seedGlobalVariables(): { key: string; value: string }[] {
  return [
    { key: 'baseUrl', value: 'https://api.test.demo.com' },
    { key: 'timeout', value: '10000' },
    { key: 'appSecret', value: 'test_secret_demo_key' },
    { key: 'loginToken', value: '{{loginToken}}' },
    { key: 'traceId', value: '{{timestamp}}_{{randomNum}}' },
    { key: 'userId', value: '10001' },
    { key: 'orderStatus', value: 'pending' },
  ]
}

export function seedMetaByKey(): Record<string, GlobalParamMeta> {
  const m: Record<string, GlobalParamMeta> = {}
  const defs: [string, Partial<GlobalParamMeta>][] = [
    ['baseUrl', { groupKey: 'sys-basic', category: 'system', refCount: 28 }],
    ['timeout', { groupKey: 'sys-basic', category: 'system', type: 'number', refCount: 18 }],
    ['appSecret', { groupKey: 'sys-auth', category: 'system', type: 'secret', sensitive: true, refCount: 12 }],
    ['loginToken', { groupKey: 'sys-auth', category: 'system', refCount: 22 }],
    ['traceId', { groupKey: 'sys-basic', category: 'system', refCount: 9 }],
    ['userId', { groupKey: 'biz-user', refCount: 15 }],
    ['orderStatus', { groupKey: 'biz-order', refCount: 8 }],
  ]
  for (const [key, partial] of defs) {
    m[key] = { ...defaultMetaForKey(key), ...partial, name: partial.name || key }
  }
  return m
}

function storeKey(projectId: number) {
  return `api-auto-global-param-draft:v1:${projectId}`
}

export function loadGlobalParamDraft(projectId: number): GlobalParamDraftStore {
  try {
    const raw = localStorage.getItem(storeKey(projectId))
    if (!raw) return { metaByKey: {}, changeLog: [] }
    const parsed = JSON.parse(raw) as GlobalParamDraftStore
    return {
      metaByKey: parsed.metaByKey || {},
      changeLog: Array.isArray(parsed.changeLog) ? parsed.changeLog : [],
    }
  } catch {
    return { metaByKey: {}, changeLog: [] }
  }
}

export function saveGlobalParamDraft(projectId: number, store: GlobalParamDraftStore) {
  try {
    localStorage.setItem(storeKey(projectId), JSON.stringify(store))
  } catch {
    /* ignore */
  }
}

export function appendChangeLog(
  store: GlobalParamDraftStore,
  action: string,
  detail: string,
  operator = '当前用户',
) {
  store.changeLog.unshift({
    id: `chg-${Date.now()}`,
    time: new Date().toISOString().replace('T', ' ').slice(0, 19),
    action,
    detail,
    operator,
  })
  store.changeLog = store.changeLog.slice(0, 200)
}

export function paramTypeLabel(t: GlobalParamType) {
  const map: Record<GlobalParamType, string> = {
    string: 'string',
    number: 'number',
    boolean: 'boolean',
    json: 'json',
    secret: 'secret',
  }
  return map[t] || t
}

export function paramTypeTagColor(
  t: GlobalParamType,
): 'primary' | 'secondary' | 'warning' | 'danger' | 'neutral' {
  if (t === 'string') return 'secondary'
  if (t === 'number') return 'primary'
  if (t === 'secret') return 'danger'
  if (t === 'json') return 'warning'
  return 'neutral'
}

export function maskValue(row: { type: GlobalParamType; value: string }, revealed: boolean) {
  if (row.type === 'secret' && !revealed) {
    const v = row.value || ''
    if (v.length <= 4) return '****'
    return `${v.slice(0, 4)}******`
  }
  return row.value
}
