/** 加密接口调通：项目级本地草稿 */

import { defaultAssertRules, type ExternalAssertRule } from './useApiExternalDraft'

export type EncDebugStatus = 'success' | 'progress' | 'failed' | 'pending'

export interface EncDebugSettings {
  timeoutSec: number
  verifySsl: boolean
  autoSaveOnSuccess: boolean
  stopOnAssertFail: boolean
}

export interface EncConfig {
  scheme: string
  dataEncryption: string
  paramLocation: 'body' | 'header' | 'query'
  aesKeyB64: string
  aesIvB64: string
  rsaPublicKey: string
  signAlgorithm: string
  signSecret: string
  keyId: string
}

export interface EncDebugInfo {
  verified: boolean
  lastDebugAt: string
  user: string
  remark: string
}

export interface EncDebugLogRow {
  id: string
  at: string
  phase: 'request' | 'response'
  step: string
  detail: string
}

export interface EncInterfaceRow {
  id: string
  backendId?: number
  httpRequestId?: number
  moduleKey: string
  moduleLabel: string
  method: string
  path: string
  title: string
  status: EncDebugStatus
  config: EncConfig
  debugInfo: EncDebugInfo
  plainBody: string
  headers: { key: string; value: string; enabled: boolean }[]
  baseUrl: string
  preScript: string
  postScript: string
  assertRules: ExternalAssertRule[]
  debugSettings: EncDebugSettings
}

export interface ApiEncDraft {
  interfaces: EncInterfaceRow[]
}

const LS_PREFIX = 'apitest-enc-draft:'

export const ENC_MODULE_OPTIONS = [
  { key: 'user', label: '用户模块' },
  { key: 'order', label: '订单模块' },
  { key: 'product', label: '商品模块' },
  { key: 'payment', label: '支付模块' },
]

export function defaultEncDebugSettings(): EncDebugSettings {
  return {
    timeoutSec: 30,
    verifySsl: false,
    autoSaveOnSuccess: true,
    stopOnAssertFail: true,
  }
}

export function defaultEncConfig(): EncConfig {
  return {
    scheme: 'AES + RSA + 签名',
    dataEncryption: 'AES-256-CBC',
    paramLocation: 'body',
    aesKeyB64: '',
    aesIvB64: '',
    rsaPublicKey: '',
    signAlgorithm: 'HMAC-SHA256',
    signSecret: '',
    keyId: 'ecommerce_test_2024',
  }
}

function mapEncStatus(raw: string): EncDebugStatus {
  if (raw === 'passed' || raw === 'success') return 'success'
  if (raw === 'progress') return 'progress'
  if (raw === 'failed') return 'failed'
  return 'pending'
}

export function loadEncDraft(projectId: number): ApiEncDraft {
  try {
    const raw = localStorage.getItem(`${LS_PREFIX}${projectId}`)
    if (!raw) return emptyEncDraft()
    const j = JSON.parse(raw) as ApiEncDraft
    if (!Array.isArray(j.interfaces)) return emptyEncDraft()
    return j
  } catch {
    return emptyEncDraft()
  }
}

export function saveEncDraft(projectId: number, draft: ApiEncDraft) {
  try {
    localStorage.setItem(`${LS_PREFIX}${projectId}`, JSON.stringify(draft))
  } catch {
    /* quota */
  }
}

export function newEncInterfaceId(): string {
  return `enc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

export function newEncLogId(): string {
  return `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
}

export function statusLabel(s: EncDebugStatus): string {
  const m: Record<EncDebugStatus, string> = {
    success: '已调通',
    progress: '调通中',
    failed: '调通失败',
    pending: '未调通',
  }
  return m[s] || s
}

export function encStatusTagColor(
  s: EncDebugStatus,
): 'secondary' | 'warning' | 'danger' | 'neutral' {
  if (s === 'success') return 'secondary'
  if (s === 'progress') return 'warning'
  if (s === 'failed') return 'danger'
  return 'neutral'
}

export function encRowFromBackend(raw: Record<string, unknown>): EncInterfaceRow {
  const cfg = (raw.interface_config || {}) as Partial<EncInterfaceRow>
  const clientId = String(cfg.id || (cfg as { clientId?: string }).clientId || raw.id || newEncInterfaceId())
  const mod = ENC_MODULE_OPTIONS.find((m) => m.key === (raw.module_key || cfg.moduleKey))
  return {
    id: clientId,
    backendId: Number(raw.id),
    httpRequestId: cfg.httpRequestId,
    moduleKey: String(raw.module_key || cfg.moduleKey || 'other'),
    moduleLabel: String(cfg.moduleLabel || mod?.label || '其他'),
    method: String(cfg.method || 'POST'),
    path: String(cfg.path || '/'),
    title: String(raw.name || cfg.title || '加密接口'),
    status: mapEncStatus(String(raw.enc_status || cfg.status || 'pending')),
    config: { ...defaultEncConfig(), ...(cfg.config || {}) },
    debugInfo: {
      verified: Boolean((cfg.debugInfo as EncDebugInfo | undefined)?.verified),
      lastDebugAt: String((cfg.debugInfo as EncDebugInfo | undefined)?.lastDebugAt ?? ''),
      user: String((cfg.debugInfo as EncDebugInfo | undefined)?.user ?? ''),
      remark: String((cfg.debugInfo as EncDebugInfo | undefined)?.remark ?? ''),
    },
    plainBody: String(cfg.plainBody || '{}'),
    headers: Array.isArray(cfg.headers)
      ? cfg.headers
      : [{ key: 'Content-Type', value: 'application/json', enabled: true }],
    baseUrl: String(cfg.baseUrl || 'https://api.example.com'),
    preScript: String(cfg.preScript || ''),
    postScript: String(cfg.postScript || ''),
    assertRules: Array.isArray(cfg.assertRules) ? cfg.assertRules : defaultAssertRules(),
    debugSettings: { ...defaultEncDebugSettings(), ...(cfg.debugSettings || {}) },
  }
}

export function encRowToPayload(row: EncInterfaceRow, projectId: number) {
  const { backendId: _bid, ...cfg } = row
  return {
    project_id: projectId,
    name: row.title,
    module_key: row.moduleKey,
    enc_status: row.status,
    remark: row.debugInfo.remark || undefined,
    interface_config: { ...cfg, clientId: row.id },
  }
}

export function emptyEncDraft(): ApiEncDraft {
  return { interfaces: [] }
}
