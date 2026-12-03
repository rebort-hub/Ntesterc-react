/** 外部服务调用：项目级本地草稿 */

import type { PathVarRow } from './externalPathUtils'

export type ExternalServiceType = 'http' | 'dubbo' | 'database' | 'other'

export interface ExternalAssertRule {
  id: string
  label: string
  kind: 'status' | 'jsonpath_eq' | 'jsonpath_exists'
  jsonPath?: string
  expected?: string
}

export interface ExternalCallRecord {
  id: string
  at: string
  statusCode: number
  durationMs: number
  sizeB: number
  ok: boolean
}

export interface ExternalServiceRow {
  id: string
  backendId?: number
  name: string
  serviceType: ExternalServiceType
  baseUrl: string
  description: string
  tags: string[]
  owner: string
  enabled: boolean
  method: string
  path: string
  pathVars: PathVarRow[]
  queryParams: PathVarRow[]
  headers: PathVarRow[]
  bodyText: string
  authType: string
  extraConfigJson: string
  preScript: string
  postScript: string
  assertRules: ExternalAssertRule[]
  callHistory: ExternalCallRecord[]
}

export interface ApiExternalDraft {
  services: ExternalServiceRow[]
}

const LS_PREFIX = 'apitest-external-draft:'

export function defaultAssertRules(): ExternalAssertRule[] {
  return [
    { id: 'a1', label: '状态码为 200', kind: 'status', expected: '200' },
    {
      id: 'a2',
      label: '响应体 JSON 路径 $.code 等于 0',
      kind: 'jsonpath_eq',
      jsonPath: '$.code',
      expected: '0',
    },
    {
      id: 'a3',
      label: '响应体 JSON 路径 $.data.id 不为空',
      kind: 'jsonpath_exists',
      jsonPath: '$.data.id',
    },
  ]
}

export function loadExternalDraft(projectId: number): ApiExternalDraft {
  try {
    const raw = localStorage.getItem(`${LS_PREFIX}${projectId}`)
    if (!raw) return emptyExternalDraft()
    const j = JSON.parse(raw) as ApiExternalDraft
    if (!Array.isArray(j.services)) return emptyExternalDraft()
    return { services: j.services.map((s) => withExternalDefaults(s as ExternalServiceRow)) }
  } catch {
    return emptyExternalDraft()
  }
}

export function saveExternalDraft(projectId: number, draft: ApiExternalDraft) {
  try {
    localStorage.setItem(`${LS_PREFIX}${projectId}`, JSON.stringify(draft))
  } catch {
    /* quota */
  }
}

export function newExternalServiceId(): string {
  return `ext_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

export function newExternalHistoryId(): string {
  return `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
}

export function serviceTypeLabel(t: ExternalServiceType): string {
  const m: Record<ExternalServiceType, string> = {
    http: 'HTTP',
    dubbo: 'Dubbo',
    database: '数据库',
    other: '其他',
  }
  return m[t] || t
}

function withExternalDefaults(row: ExternalServiceRow): ExternalServiceRow {
  return {
    ...row,
    extraConfigJson: row.extraConfigJson ?? '{}',
    preScript: row.preScript ?? '',
    postScript: row.postScript ?? '',
  }
}

export function externalRowFromBackend(raw: Record<string, unknown>): ExternalServiceRow {
  const cfg = (raw.service_config || {}) as Partial<ExternalServiceRow>
  const clientId = String(cfg.id || (cfg as { clientId?: string }).clientId || raw.id || newExternalServiceId())
  const enabledRaw = raw.enabled ?? cfg.enabled
  const enabled = enabledRaw !== false && enabledRaw !== 0 && enabledRaw !== '0'
  return withExternalDefaults({
    id: clientId,
    backendId: Number(raw.id),
    name: String(raw.name || cfg.name || '外部服务'),
    serviceType: String(raw.service_type || cfg.serviceType || 'http') as ExternalServiceType,
    baseUrl: String(cfg.baseUrl || ''),
    description: String(cfg.description || raw.remark || ''),
    tags: Array.isArray(cfg.tags) ? cfg.tags : [],
    owner: String(cfg.owner || ''),
    enabled,
    method: String(cfg.method || 'GET'),
    path: String(cfg.path || '/'),
    pathVars: Array.isArray(cfg.pathVars) ? cfg.pathVars : [],
    queryParams: Array.isArray(cfg.queryParams) ? cfg.queryParams : [],
    headers: Array.isArray(cfg.headers) ? cfg.headers : [],
    bodyText: String(cfg.bodyText || ''),
    authType: String(cfg.authType || 'none'),
    extraConfigJson: String(cfg.extraConfigJson || '{}'),
    preScript: String(cfg.preScript || ''),
    postScript: String(cfg.postScript || ''),
    assertRules: Array.isArray(cfg.assertRules) ? cfg.assertRules : defaultAssertRules(),
    callHistory: Array.isArray(cfg.callHistory) ? cfg.callHistory : [],
  })
}

export function externalRowToPayload(row: ExternalServiceRow, projectId: number) {
  const { backendId: _bid, callHistory, ...cfg } = row
  return {
    project_id: projectId,
    name: row.name,
    service_type: row.serviceType,
    enabled: row.enabled,
    remark: row.description || undefined,
    service_config: { ...cfg, clientId: row.id, callHistory },
  }
}

export function emptyExternalDraft(): ApiExternalDraft {
  return { services: [] }
}
