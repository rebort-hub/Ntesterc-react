/** 鉴权扩展草稿（环境、脚本、预览 URL 等，后端未落库前本地持久化） */

export type AuthConfigSource = 'manual' | 'env' | 'global' | 'script'
export type AuthPlacement = 'header' | 'query'

export interface PreviewKvRow {
  key: string
  value: string
}

export interface ApiAuthDraft {
  description: string
  environmentId: number | null
  configSource: AuthConfigSource
  tokenPrefix: string
  placement: AuthPlacement
  headerName: string
  paramPosition: AuthPlacement
  ignoreSsl: boolean
  enabled: boolean
  remarks: string
  previewUrl: string
  previewMethod: string
  previewQuery: PreviewKvRow[]
  usageCount: number
  recycleCount: number
}

export const AUTH_TYPE_OPTIONS = [
  { value: 'bearer', label: 'Bearer Token', tag: 'Bearer', tagType: 'primary' as const },
  { value: 'basic', label: 'Basic Auth', tag: 'Basic', tagType: 'warning' as const },
  { value: 'apikey', label: 'API Key', tag: 'API Key', tagType: 'success' as const },
  { value: 'digest', label: 'Digest', tag: 'Digest', tagType: 'info' as const },
  { value: 'oauth2', label: 'OAuth2.0', tag: 'OAuth2.0', tagType: 'danger' as const },
  { value: 'jwt', label: 'JWT', tag: 'JWT', tagType: 'info' as const },
  { value: 'custom', label: '自定义', tag: '自定义', tagType: 'info' as const },
  { value: 'none', label: '无鉴权', tag: 'None', tagType: 'info' as const },
]

export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']

export function authTypeMeta(type: string) {
  return AUTH_TYPE_OPTIONS.find(o => o.value === type) || AUTH_TYPE_OPTIONS[0]
}

export function defaultAuthDraft(name?: string): ApiAuthDraft {
  return {
    description: name ? `${name} 鉴权配置` : '',
    environmentId: null,
    configSource: 'manual',
    tokenPrefix: 'Bearer',
    placement: 'header',
    headerName: 'Authorization',
    paramPosition: 'header',
    ignoreSsl: false,
    enabled: true,
    remarks: '',
    previewUrl: 'https://httpbin.org/get',
    previewMethod: 'GET',
    previewQuery: [],
    usageCount: 0,
    recycleCount: 0,
  }
}

function draftKey(projectId: number, authId: number) {
  return `api-auto-auth-draft:v1:${projectId}:${authId}`
}

export function loadAuthDraft(projectId: number, authId: number, name?: string): ApiAuthDraft {
  try {
    const raw = localStorage.getItem(draftKey(projectId, authId))
    if (!raw) return defaultAuthDraft(name)
    const parsed = JSON.parse(raw) as Partial<ApiAuthDraft>
    const base = defaultAuthDraft(name)
    return {
      ...base,
      ...parsed,
      previewQuery: Array.isArray(parsed.previewQuery) ? parsed.previewQuery : base.previewQuery,
    }
  } catch {
    return defaultAuthDraft(name)
  }
}

export function saveAuthDraft(projectId: number, authId: number, draft: ApiAuthDraft) {
  try {
    localStorage.setItem(draftKey(projectId, authId), JSON.stringify(draft))
  } catch {
    /* ignore */
  }
}

export interface AuthConfigFields {
  token?: string
  username?: string
  password?: string
  headerName?: string
  headerValue?: string
  tokenPrefix?: string
  placement?: AuthPlacement
  headerNameKey?: string
  oauthGrantType?: string
  oauthTokenUrl?: string
  oauthClientId?: string
  oauthClientSecret?: string
  oauthScope?: string
  oauthAccessToken?: string
  jwtSecret?: string
  jwtAlgorithm?: string
  jwtPayload?: string
  customHeaderName?: string
  customHeaderValue?: string
}

export function buildAuthConfig(authType: string, fields: AuthConfigFields): Record<string, unknown> {
  const t = authType.toLowerCase()
  if (t === 'bearer') {
    return {
      token: fields.token || '',
      prefix: fields.tokenPrefix || 'Bearer',
      placement: fields.placement || 'header',
      header_name: fields.headerNameKey || 'Authorization',
    }
  }
  if (t === 'basic' || t === 'digest') {
    return { username: fields.username || '', password: fields.password || '' }
  }
  if (t === 'apikey') {
    return {
      header_name: fields.headerName || 'X-API-Key',
      header_value: fields.headerValue || fields.token || '',
    }
  }
  if (t === 'oauth2') {
    return {
      grant_type: fields.oauthGrantType || 'password',
      token_url: fields.oauthTokenUrl || '',
      client_id: fields.oauthClientId || '',
      client_secret: fields.oauthClientSecret || '',
      scope: fields.oauthScope || '',
      access_token: fields.oauthAccessToken || fields.token || '',
      username: fields.username || '',
      password: fields.password || '',
    }
  }
  if (t === 'jwt') {
    return {
      secret: fields.jwtSecret || '',
      algorithm: fields.jwtAlgorithm || 'HS256',
      payload: fields.jwtPayload || '{}',
      token: fields.token || '',
    }
  }
  if (t === 'custom') {
    return {
      header_name: fields.customHeaderName || 'X-Auth',
      header_value: fields.customHeaderValue || fields.headerValue || '',
    }
  }
  return {}
}

export function parseAuthConfig(authType: string, config: Record<string, unknown> | null | undefined) {
  const cfg = config || {}
  const t = authType.toLowerCase()
  const base = {
    token: '',
    tokenPrefix: 'Bearer',
    placement: 'header' as AuthPlacement,
    headerName: 'Authorization',
    username: '',
    password: '',
    headerValue: '',
    oauthGrantType: 'password',
    oauthTokenUrl: '',
    oauthClientId: '',
    oauthClientSecret: '',
    oauthScope: '',
    oauthAccessToken: '',
    jwtSecret: '',
    jwtAlgorithm: 'HS256',
    jwtPayload: '{}',
    customHeaderName: 'X-Auth',
    customHeaderValue: '',
  }
  if (t === 'bearer') {
    return {
      ...base,
      token: String(cfg.token ?? ''),
      tokenPrefix: String(cfg.prefix ?? 'Bearer'),
      placement: (cfg.placement as AuthPlacement) || 'header',
      headerName: String(cfg.header_name ?? 'Authorization'),
    }
  }
  if (t === 'basic' || t === 'digest') {
    return {
      ...base,
      username: String(cfg.username ?? ''),
      password: String(cfg.password ?? ''),
    }
  }
  if (t === 'apikey') {
    return {
      ...base,
      token: String(cfg.header_value ?? cfg.value ?? ''),
      headerName: String(cfg.header_name ?? cfg.name ?? 'X-API-Key'),
      headerValue: String(cfg.header_value ?? cfg.value ?? ''),
    }
  }
  if (t === 'oauth2') {
    return {
      ...base,
      token: String(cfg.access_token ?? ''),
      oauthGrantType: String(cfg.grant_type ?? 'password'),
      oauthTokenUrl: String(cfg.token_url ?? ''),
      oauthClientId: String(cfg.client_id ?? ''),
      oauthClientSecret: String(cfg.client_secret ?? ''),
      oauthScope: String(cfg.scope ?? ''),
      oauthAccessToken: String(cfg.access_token ?? ''),
      username: String(cfg.username ?? ''),
      password: String(cfg.password ?? ''),
    }
  }
  if (t === 'jwt') {
    return {
      ...base,
      token: String(cfg.token ?? ''),
      jwtSecret: String(cfg.secret ?? ''),
      jwtAlgorithm: String(cfg.algorithm ?? 'HS256'),
      jwtPayload: typeof cfg.payload === 'string' ? cfg.payload : JSON.stringify(cfg.payload ?? {}, null, 2),
    }
  }
  if (t === 'custom') {
    return {
      ...base,
      customHeaderName: String(cfg.header_name ?? 'X-Auth'),
      customHeaderValue: String(cfg.header_value ?? ''),
      headerValue: String(cfg.header_value ?? ''),
    }
  }
  return base
}

export function buildPreviewHeaders(
  authType: string,
  draft: ApiAuthDraft,
  parsed: ReturnType<typeof parseAuthConfig>,
): { key: string; value: string; locked?: boolean }[] {
  const rows: { key: string; value: string; locked?: boolean }[] = [
    { key: 'Content-Type', value: 'application/json' },
    { key: 'Accept', value: 'application/json' },
  ]
  const t = authType.toLowerCase()
  if (!draft.enabled || t === 'none') return rows

  const token = parsed.token || parsed.oauthAccessToken || parsed.headerValue || parsed.customHeaderValue

  if (t === 'bearer' && token) {
    const prefix = parsed.tokenPrefix ? `${parsed.tokenPrefix} ` : ''
    const val = `${prefix}${token}`.trim()
    if (draft.placement === 'header') {
      rows.unshift({ key: parsed.headerName || 'Authorization', value: val, locked: true })
    }
  } else if ((t === 'basic' || t === 'digest') && parsed.username) {
    const raw = btoa(unescape(encodeURIComponent(`${parsed.username}:${parsed.password}`)))
    rows.unshift({ key: 'Authorization', value: `Basic ${raw}`, locked: true })
  } else if (t === 'apikey' && parsed.headerValue) {
    rows.unshift({ key: parsed.headerName || 'X-API-Key', value: parsed.headerValue, locked: true })
  } else if ((t === 'oauth2' || t === 'jwt') && token) {
    rows.unshift({ key: 'Authorization', value: `Bearer ${token}`, locked: true })
  } else if (t === 'custom' && parsed.customHeaderValue) {
    rows.unshift({ key: parsed.customHeaderName || 'X-Auth', value: parsed.customHeaderValue, locked: true })
  }
  return rows
}

function esc(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
}

export function buildCodeSnippet(
  lang: string,
  method: string,
  url: string,
  headers: { key: string; value: string }[],
): string {
  const hdrs = headers.filter(h => h.key.trim())
  if (lang === 'curl') {
    const lines = [`curl -X ${method} '${esc(url)}' \\`]
    for (const h of hdrs) {
      lines.push(`  -H '${esc(h.key)}: ${esc(h.value)}' \\`)
    }
    return lines.join('\n').replace(/ \\$/, '')
  }
  if (lang === 'JavaScript') {
    const hobj = hdrs.map(h => `    '${esc(h.key)}': '${esc(h.value)}'`).join(',\n')
    return `fetch('${esc(url)}', {
  method: '${method}',
  headers: {
${hobj}
  }
}).then(r => r.json()).then(console.log)`
  }
  if (lang === 'Python') {
    const hobj = hdrs.map(h => `    "${h.key}": "${h.value.replace(/"/g, '\\"')}"`).join(',\n')
    return `import requests

resp = requests.${method.toLowerCase()}(
    "${url}",
    headers={
${hobj}
    },
    timeout=30,
)
print(resp.status_code, resp.text)`
  }
  if (lang === 'Java') {
    return `// OkHttp 示例\nHttpUrl url = HttpUrl.parse("${url}");\nRequest.Builder builder = new Request.Builder().url(url).${method}();\n// 逐行 addHeader(...)\n`
  }
  if (lang === 'Go') {
    return `req, _ := http.NewRequest("${method}", "${url}", nil)\n// req.Header.Set("Authorization", "...")\nclient := &http.Client{}\nresp, err := client.Do(req)`
  }
  if (lang === 'PHP') {
    const lines = hdrs.map(h => `  "${h.key}: ${h.value}"`).join(',\n')
    return `$ch = curl_init("${url}");\ncurl_setopt($ch, CURLOPT_CUSTOMREQUEST, "${method}");\ncurl_setopt($ch, CURLOPT_HTTPHEADER, [\n${lines}\n]);`
  }
  return buildCodeSnippet('curl', method, url, headers)
}

export interface HttpPreviewResult {
  ok: boolean
  status_code?: number
  duration_ms?: number
  headers?: { key: string; value: string }[]
  body_text?: string
  body_json?: unknown
  content_type?: string
  request_url?: string
  request_method?: string
  error?: string
}

export function formatPreviewBody(res: HttpPreviewResult): string {
  if (!res.ok) return res.error || '请求失败'
  if (res.body_json != null) {
    try {
      return JSON.stringify(res.body_json, null, 2)
    } catch {
      /* fall through */
    }
  }
  return res.body_text || ''
}
