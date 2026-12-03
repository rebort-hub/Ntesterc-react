/** 接口集合扩展草稿 */

export type ColFolderKey = 'user' | 'product' | 'order' | 'pay' | 'public' | 'other' | 'uncategorized'

export interface ApiColMockRule {
  id: string
  request_id: number
  name: string
  method: string
  path: string
  enabled: boolean
  status_code: number
  delay_ms: number
  body: string
  response_mode?: 'static' | 'python'
  response_script?: string
}

export interface ApiColDraft {
  folderKey: ColFolderKey
  description: string
  tags: string[]
  status: 'enabled' | 'disabled'
  creator: string
  createdAt: string
  updatedAt: string
  caseCount: number
  linkedCaseIds: number[]
  linkedEnvIds: number[]
  mockEnabled: boolean
  mockBasePath: string
  mockRules: ApiColMockRule[]
}

export const COL_FOLDER_OPTIONS: { key: ColFolderKey; label: string }[] = [
  { key: 'user', label: '用户模块' },
  { key: 'product', label: '商品模块' },
  { key: 'order', label: '订单模块' },
  { key: 'pay', label: '支付模块' },
  { key: 'public', label: '公共模块' },
  { key: 'other', label: '其他模块' },
  { key: 'uncategorized', label: '未分类' },
]

export function folderLabel(key: ColFolderKey) {
  return COL_FOLDER_OPTIONS.find((o) => o.key === key)?.label || key
}

export function defaultColDraft(name?: string): ApiColDraft {
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19)
  return {
    folderKey: 'user',
    description: name ? `${name} 相关接口集合` : '',
    tags: [],
    status: 'enabled',
    creator: '当前用户',
    createdAt: now,
    updatedAt: now,
    caseCount: 0,
    linkedCaseIds: [],
    linkedEnvIds: [],
    mockEnabled: false,
    mockBasePath: '',
    mockRules: [],
  }
}

export function newMockRuleId() {
  return `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function syncMockRulesFromSteps(
  steps: { request_id?: number }[],
  requests: Map<number, { name: string; method: string; url_path: string }>,
  existing: ApiColMockRule[],
): ApiColMockRule[] {
  const byReq = new Map(existing.map((r) => [r.request_id, r]))
  const out: ApiColMockRule[] = []
  for (const s of steps) {
    const rid = Number(s.request_id)
    if (!rid) continue
    const req = requests.get(rid)
    const prev = byReq.get(rid)
    out.push({
      id: prev?.id || newMockRuleId(),
      request_id: rid,
      name: req?.name || prev?.name || `#${rid}`,
      method: (req?.method || prev?.method || 'GET').toUpperCase(),
      path: req?.url_path || prev?.path || '/',
      enabled: prev?.enabled ?? true,
      status_code: prev?.status_code ?? 200,
      delay_ms: prev?.delay_ms ?? 0,
      body: prev?.body ?? '{\n  "code": 0,\n  "message": "ok",\n  "data": {}\n}',
    })
  }
  return out
}

export function defaultMockBasePath(colId: number) {
  return `/mock/collection-${colId}`
}

function draftKey(projectId: number, colId: number) {
  return `api-auto-col-draft:v1:${projectId}:${colId}`
}

export function loadColDraft(projectId: number, colId: number, name?: string): ApiColDraft {
  try {
    const raw = localStorage.getItem(draftKey(projectId, colId))
    if (!raw) return defaultColDraft(name)
    return { ...defaultColDraft(name), ...JSON.parse(raw) }
  } catch {
    return defaultColDraft(name)
  }
}

export function saveColDraft(projectId: number, colId: number, draft: ApiColDraft) {
  try {
    const next = { ...draft, updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 19) }
    localStorage.setItem(draftKey(projectId, colId), JSON.stringify(next))
  } catch {
    /* ignore */
  }
}

export function stepCount(steps: unknown): number {
  return Array.isArray(steps) ? steps.length : 0
}
