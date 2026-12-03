/** 环境扩展草稿（分组、描述等，后端未落库前本地持久化） */

export type EnvGroupKey = 'all' | 'dev' | 'test' | 'pre' | 'prod' | 'custom'
export type EnvVarType = 'default' | 'custom' | 'system'

export interface EnvVarRow {
  id: string
  key: string
  varType: EnvVarType
  value: string
  currentValue: string
  description: string
  secret: boolean
}

export interface ApiEnvDraft {
  envCode: string
  group: EnvGroupKey
  description: string
  isPublic: boolean
  shareWith: string[]
  creator: string
  createdAt: string
  updatedAt: string
  headersJson: string
  cookiesJson: string
  preScript: string
  postScript: string
  sslCert: string
  httpSettingsJson: string
}

let seq = 0

export function newVarId() {
  seq += 1
  return `v-${Date.now()}-${seq}`
}

export function emptyVarRow(partial?: Partial<EnvVarRow>): EnvVarRow {
  return {
    id: newVarId(),
    key: '',
    varType: 'custom',
    value: '',
    currentValue: '',
    description: '',
    secret: false,
    ...partial,
  }
}

export const ENV_GROUP_OPTIONS: { value: EnvGroupKey; label: string }[] = [
  { value: 'dev', label: '开发环境' },
  { value: 'test', label: '测试环境' },
  { value: 'pre', label: '预发布环境' },
  { value: 'prod', label: '生产环境' },
  { value: 'custom', label: '其他' },
]

export function defaultEnvDraft(envId?: number, name?: string): ApiEnvDraft {
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19)
  return {
    envCode: envId != null ? `env_${String(envId).padStart(3, '0')}` : 'env_new',
    group: 'test',
    description: name ? `${name} 环境配置` : '',
    isPublic: false,
    shareWith: [],
    creator: '',
    createdAt: now,
    updatedAt: now,
    headersJson: '[]',
    cookiesJson: '[]',
    preScript: '',
    postScript: '',
    sslCert: '',
    httpSettingsJson: '{\n  "followRedirects": true,\n  "maxRedirects": 5\n}',
  }
}

function draftKey(projectId: number, envId: number) {
  return `api-auto-env-draft:v1:${projectId}:${envId}`
}

export function loadEnvDraft(projectId: number, envId: number, name?: string): ApiEnvDraft {
  try {
    const raw = localStorage.getItem(draftKey(projectId, envId))
    if (!raw) return defaultEnvDraft(envId, name)
    return { ...defaultEnvDraft(envId, name), ...JSON.parse(raw) }
  } catch {
    return defaultEnvDraft(envId, name)
  }
}

export function saveEnvDraft(projectId: number, envId: number, draft: ApiEnvDraft) {
  try {
    const next = { ...draft, updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 19) }
    localStorage.setItem(draftKey(projectId, envId), JSON.stringify(next))
  } catch {
    /* ignore */
  }
}

export function parseVariablesFromApi(raw: unknown, baseUrl?: string): EnvVarRow[] {
  const rows: EnvVarRow[] = []
  const list = Array.isArray(raw) ? raw : []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    const key = String(o.key ?? '').trim()
    if (!key) continue
    const val = String(o.value ?? '')
    const secret = !!(o.secret || /secret|token|password|appsecret/i.test(key))
    rows.push(
      emptyVarRow({
        key,
        varType: (o.type as EnvVarType) || (o.varType as EnvVarType) || 'custom',
        value: val,
        currentValue: String(o.currentValue ?? val),
        description: String(o.description ?? ''),
        secret,
      }),
    )
  }
  if (baseUrl && !rows.some(r => r.key === 'baseUrl')) {
    rows.unshift(
      emptyVarRow({
        key: 'baseUrl',
        varType: 'default',
        value: baseUrl,
        currentValue: baseUrl,
        description: '环境根地址',
        secret: false,
      }),
    )
  }
  return rows.length ? rows : [emptyVarRow()]
}

export function variablesToApiPayload(rows: EnvVarRow[]) {
  return rows
    .filter(r => r.key.trim())
    .map(r => ({
      key: r.key.trim(),
      value: r.value,
      type: r.varType,
      description: r.description || undefined,
      secret: r.secret || undefined,
      currentValue: r.currentValue || r.value,
    }))
}

export function groupFromEnv(envGroup?: string): EnvGroupKey {
  const g = (envGroup || 'test') as EnvGroupKey
  return ['dev', 'test', 'pre', 'prod', 'custom'].includes(g) ? g : 'test'
}
