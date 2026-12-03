import type { ApiAutoFolderTreeNode } from '@/api/apitest/types'

export const BODY_FORM_DEFAULT = `[
  {
    "key": "",
    "value": "",
    "enabled": true,
    "description": "",
    "type": "string"
  }
]`

export const PARAM_TYPE_OPTIONS = [
  { label: 'string', value: 'string' },
  { label: 'integer', value: 'integer' },
  { label: 'boolean', value: 'boolean' },
  { label: 'number', value: 'number' },
  { label: 'array', value: 'array' },
]

export const BODY_FORM_TYPE_OPTIONS = [...PARAM_TYPE_OPTIONS, { label: 'file', value: 'file' }]

export const RAW_CONTENT_TYPE_OPTIONS = [
  { label: 'JSON', value: 'application/json' },
  { label: 'Text', value: 'text/plain' },
  { label: 'XML', value: 'application/xml' },
  { label: 'HTML', value: 'text/html' },
  { label: 'JavaScript', value: 'application/javascript' },
]

const RAW_CONTENT_TYPE_ALIASES: Record<string, string> = {
  json: 'application/json',
  'application/json': 'application/json',
  text: 'text/plain',
  'text/plain': 'text/plain',
  xml: 'application/xml',
  'application/xml': 'application/xml',
  html: 'text/html',
  'text/html': 'text/html',
  javascript: 'application/javascript',
  'application/javascript': 'application/javascript',
}

export function normalizeRawContentType(value?: string | null): string {
  const raw = String(value || '').trim().toLowerCase()
  if (!raw) return 'application/json'
  return RAW_CONTENT_TYPE_ALIASES[raw] ?? value ?? 'application/json'
}

export interface RequestRow {
  id: number
  name: string
  code?: string
  method: string
  url_path?: string
  path?: string
  folder_id?: number | null
  protocol?: string
  headers?: unknown[]
  query?: unknown[]
  body_type?: string
  body_json?: unknown
  body_text?: string | null
  auth_profile_id?: number | null
  extracts?: unknown[]
  asserts?: unknown[]
  extra_config?: Record<string, unknown>
  pre_script?: string | null
  post_script?: string | null
  timeout_sec?: number
  connect_timeout_sec?: number
  read_timeout_sec?: number
  retry_count?: number
  retry_interval_ms?: number
  retry_on_assert_fail?: boolean
  retry_on_http_error?: boolean
}

export type RequestAuthSource = 'none' | 'profile' | 'inline'
export type RequestAuthType = 'none' | 'bearer' | 'basic'

export interface EditorState {
  id?: number
  name: string
  code?: string
  folder_id?: number | null
  protocol: string
  method: string
  url_path: string
  queryJson: string
  headersJson: string
  cookiesJson: string
  authSource: RequestAuthSource
  auth_profile_id: number | null
  authType: RequestAuthType
  authBearer: string
  authBasicUser: string
  authBasicPass: string
  body_type: string
  bodyJson: string
  bodyFormJson: string
  body_text: string
  pre_script: string
  post_script: string
  verify_ssl: boolean
  ssl_cert: string
  timeout_sec: number
  connect_timeout_sec: number
  read_timeout_sec: number
  retry_count: number
  retry_interval_ms: number
  retry_on_assert_fail: boolean
  retry_on_http_error: boolean
  extraConfigJson: string
}

export interface StudioTreeNode {
  key: string
  title: string
  isReq?: boolean
  reqId?: number
  folderId?: number
  method?: string
  children?: StudioTreeNode[]
}

export interface DocTab {
  key: string
  name: string
  method: string
  reqId?: number
}

export function defaultEditor(): EditorState {
  return {
    name: '新接口',
    protocol: 'http',
    method: 'GET',
    url_path: '',
    queryJson: BODY_FORM_DEFAULT,
    headersJson: BODY_FORM_DEFAULT,
    cookiesJson: BODY_FORM_DEFAULT,
    authSource: 'none',
    auth_profile_id: null,
    authType: 'none',
    authBearer: '',
    authBasicUser: '',
    authBasicPass: '',
    body_type: 'json',
    bodyJson: '{}',
    bodyFormJson: BODY_FORM_DEFAULT,
    body_text: '',
    pre_script: '',
    post_script: '',
    verify_ssl: true,
    ssl_cert: '',
    timeout_sec: 30,
    connect_timeout_sec: 10,
    read_timeout_sec: 30,
    retry_count: 0,
    retry_interval_ms: 500,
    retry_on_assert_fail: true,
    retry_on_http_error: true,
    extraConfigJson: '{\n  "dubbo": {\n    "mode": "gateway_json",\n    "gateway_url": "",\n    "interface": "",\n    "method": "",\n    "parameterTypes": [],\n    "args": []\n  }\n}',
  }
}

export function normalizeBodyType(bt: string): string {
  const t = (bt || 'json').toLowerCase()
  if (t === 'form') return 'urlencoded'
  return t
}

export function safeJson(text: string) {
  try {
    return JSON.parse(text || 'null')
  } catch {
    throw new Error('JSON 格式错误')
  }
}

export function countKvBadge(json: string): number {
  try {
    const a = JSON.parse(json || '[]')
    if (!Array.isArray(a)) return 0
    return a.filter((x: { enabled?: boolean; key?: string }) => x?.enabled !== false && String(x?.key || '').trim()).length
  } catch {
    return 0
  }
}

export function methodChip(label: string): string {
  const m = String(label || '').match(/^\s*([\w.-]+)\s+/)
  return m ? m[1].toUpperCase() : '·'
}

export function treeLabelText(data: { title?: string; isReq?: boolean }): string {
  const s = String(data.title || '')
  if (!data.isReq) return s
  return s.replace(/^\s*[A-Za-z]+\s+/, '').trim() || s
}

function readExtraConfig(r: RequestRow): Record<string, unknown> {
  const extra = r.extra_config
  return extra && typeof extra === 'object' && !Array.isArray(extra) ? { ...extra } : {}
}

function authFromExtra(extra: Record<string, unknown>) {
  const profileId = extra.auth_profile_id
  if (profileId != null && profileId !== '') {
    return {
      authSource: 'profile' as RequestAuthSource,
      auth_profile_id: Number(profileId) || null,
      authType: 'none' as RequestAuthType,
      authBearer: '',
      authBasicUser: '',
      authBasicPass: '',
    }
  }
  const authType = String(extra.authType || 'none').toLowerCase() as RequestAuthType
  if (authType === 'bearer' || authType === 'basic') {
    return {
      authSource: 'inline' as RequestAuthSource,
      auth_profile_id: null,
      authType,
      authBearer: String(extra.authBearer || ''),
      authBasicUser: String(extra.authBasicUser || ''),
      authBasicPass: String(extra.authBasicPass || ''),
    }
  }
  return {
    authSource: 'none' as RequestAuthSource,
    auth_profile_id: null,
    authType: 'none' as RequestAuthType,
    authBearer: '',
    authBasicUser: '',
    authBasicPass: '',
  }
}

export function loadEditorFromRow(r: RequestRow): EditorState {
  const bt = normalizeBodyType(r.body_type || 'json')
  const bj = r.body_json
  let bodyJson = '{}'
  let bodyFormJson = BODY_FORM_DEFAULT
  let body_text = r.body_text || ''
  const extra = readExtraConfig(r)
  const cookies = extra.cookies
  const auth = authFromExtra(extra)

  if (bt === 'urlencoded' || bt === 'form_data') {
    const rows = Array.isArray(bj) ? bj : []
    bodyFormJson = rows.length ? JSON.stringify(rows, null, 2) : BODY_FORM_DEFAULT
    bodyJson = '{}'
  } else if (bt === 'graphql') {
    bodyJson = JSON.stringify(
      bj && typeof bj === 'object' && !Array.isArray(bj) ? bj : { query: '', variables: {} },
      null,
      2,
    )
  } else if (bt === 'json') {
    bodyJson = JSON.stringify(
      bj !== undefined && bj !== null && typeof bj === 'object' && !Array.isArray(bj) ? bj : {},
      null,
      2,
    )
  }

  return {
    id: r.id,
    name: r.name,
    code: r.code,
    folder_id: r.folder_id,
    protocol: r.protocol || 'http',
    method: r.method || 'GET',
    url_path: r.url_path || r.path || '/',
    queryJson: JSON.stringify(r.query || [], null, 2),
    headersJson: JSON.stringify(r.headers || [], null, 2),
    cookiesJson: JSON.stringify(Array.isArray(cookies) && cookies.length ? cookies : JSON.parse(BODY_FORM_DEFAULT), null, 2),
    ...auth,
    body_type: bt,
    bodyJson,
    bodyFormJson,
    body_text,
    pre_script: r.pre_script || '',
    post_script: r.post_script || '',
    verify_ssl: extra.verify_ssl !== false,
    ssl_cert: String(extra.client_cert_pem || ''),
    timeout_sec: r.timeout_sec ?? (Number(extra.timeout_sec) || 30),
    connect_timeout_sec: Number(extra.connect_timeout_sec) || r.connect_timeout_sec || 10,
    read_timeout_sec: Number(extra.read_timeout_sec) || r.read_timeout_sec || 30,
    retry_count: Number(extra.retry_count) || r.retry_count || 0,
    retry_interval_ms: Number(extra.retry_interval_ms) || r.retry_interval_ms || 500,
    retry_on_assert_fail: extra.retry_on_assert_fail !== false && r.retry_on_assert_fail !== false,
    retry_on_http_error: extra.retry_on_http_error !== false && r.retry_on_http_error !== false,
    extraConfigJson: JSON.stringify(extra, null, 2),
  }
}

export function buildPayload(editor: EditorState, projectId: number) {
  const bt = editor.body_type
  let body_json: unknown = null
  let body_text: string | null = editor.body_text?.trim() ? editor.body_text : null

  if (bt === 'none') {
    body_json = null
    body_text = null
  } else if (bt === 'json' || bt === 'graphql') {
    body_json = safeJson(editor.bodyJson)
    body_text = null
  } else if (bt === 'urlencoded' || bt === 'form_data') {
    body_json = safeJson(editor.bodyFormJson)
    body_text = null
  }

  let extra_config: Record<string, unknown> = {}
  try {
    extra_config = safeJson(editor.extraConfigJson || '{}') as Record<string, unknown>
    if (typeof extra_config !== 'object' || extra_config === null || Array.isArray(extra_config)) {
      extra_config = {}
    }
  } catch {
    throw new Error('协议扩展配置 JSON 格式错误')
  }
  extra_config.verify_ssl = editor.verify_ssl
  if (editor.ssl_cert.trim()) {
    extra_config.client_cert_pem = editor.ssl_cert.trim()
  }
  extra_config.cookies = safeJson(editor.cookiesJson)
  extra_config.connect_timeout_sec = editor.connect_timeout_sec
  extra_config.read_timeout_sec = editor.read_timeout_sec
  extra_config.retry_count = editor.retry_count
  extra_config.retry_interval_ms = editor.retry_interval_ms
  extra_config.retry_on_assert_fail = editor.retry_on_assert_fail
  extra_config.retry_on_http_error = editor.retry_on_http_error
  if (editor.authSource === 'profile' && editor.auth_profile_id != null) {
    extra_config.auth_profile_id = editor.auth_profile_id
    delete extra_config.authType
    delete extra_config.authBearer
    delete extra_config.authBasicUser
    delete extra_config.authBasicPass
  } else if (editor.authSource === 'inline' && editor.authType !== 'none') {
    delete extra_config.auth_profile_id
    extra_config.authType = editor.authType
    extra_config.authBearer = editor.authBearer
    extra_config.authBasicUser = editor.authBasicUser
    extra_config.authBasicPass = editor.authBasicPass
  } else {
    delete extra_config.auth_profile_id
    extra_config.authType = 'none'
    delete extra_config.authBearer
    delete extra_config.authBasicUser
    delete extra_config.authBasicPass
  }

  return {
    project_id: projectId,
    name: editor.name,
    ...(editor.code ? { code: editor.code } : {}),
    folder_id: editor.folder_id ?? null,
    protocol: editor.protocol,
    method: editor.method,
    url_path: editor.url_path,
    headers: safeJson(editor.headersJson),
    query: safeJson(editor.queryJson),
    body_type: bt,
    body_json,
    body_text,
    extracts: [],
    asserts: [{ kind: 'structured', source: 'http_code', op: 'equals', value: 200 }],
    extra_config,
    pre_script: editor.pre_script.trim() || null,
    post_script: editor.post_script.trim() || null,
    timeout_sec: editor.timeout_sec,
    connect_timeout_sec: editor.connect_timeout_sec,
    read_timeout_sec: editor.read_timeout_sec,
    retry_count: editor.retry_count,
    retry_interval_ms: editor.retry_interval_ms,
    retry_on_assert_fail: editor.retry_on_assert_fail,
    retry_on_http_error: editor.retry_on_http_error,
  }
}

export function requestPayloadFromServerRow(r: RequestRow, projectId: number): Record<string, unknown> {
  const bt = normalizeBodyType(r.body_type || 'json')
  let body_json: unknown = null
  let body_text: string | null = r.body_text?.trim() ? r.body_text : null

  if (bt === 'none') {
    body_json = null
    body_text = null
  } else if (bt === 'json' || bt === 'graphql') {
    body_json =
      r.body_json !== undefined && r.body_json !== null
        ? r.body_json
        : bt === 'graphql'
          ? { query: '', variables: {} }
          : {}
    body_text = null
  } else if (bt === 'urlencoded' || bt === 'form_data') {
    body_json = Array.isArray(r.body_json) ? r.body_json : []
    body_text = null
  }

  return {
    project_id: projectId,
    name: r.name,
    ...(r.code ? { code: r.code } : {}),
    folder_id: r.folder_id ?? null,
    protocol: r.protocol || 'http',
    method: r.method || 'GET',
    url_path: r.url_path || r.path || '/',
    headers: r.headers || [],
    query: r.query || [],
    body_type: bt,
    body_json,
    body_text,
    extracts: r.extracts || [],
    asserts: r.asserts || [],
    extra_config: r.extra_config || {},
    pre_script: r.pre_script ?? null,
    post_script: r.post_script ?? null,
    timeout_sec: r.timeout_sec ?? 30,
    connect_timeout_sec: r.connect_timeout_sec ?? 10,
    read_timeout_sec: r.read_timeout_sec ?? 30,
    retry_count: r.retry_count ?? 0,
    retry_interval_ms: r.retry_interval_ms ?? 500,
    retry_on_assert_fail: r.retry_on_assert_fail !== false,
    retry_on_http_error: r.retry_on_http_error !== false,
  }
}

function reqToTreeNode(r: RequestRow): StudioTreeNode {
  const method = r.method || 'GET'
  return {
    key: `r-${r.id}`,
    title: `${method} ${r.name}`,
    isReq: true,
    reqId: r.id,
    method,
  }
}

function mapFolderNode(folder: ApiAutoFolderTreeNode, requests: RequestRow[]): StudioTreeNode {
  const childFolders = (folder.children || []).map(f => mapFolderNode(f, requests))
  const reqChildren = requests.filter(r => Number(r.folder_id) === folder.id).map(reqToTreeNode)
  return {
    key: `f-${folder.id}`,
    title: folder.name,
    folderId: folder.id,
    children: [...childFolders, ...reqChildren],
  }
}

export function buildStudioTree(folderTree: ApiAutoFolderTreeNode[], requests: RequestRow[]): StudioTreeNode[] {
  const folderRoots = folderTree.map(f => mapFolderNode(f, requests))
  const rootReqs = requests
    .filter(r => r.folder_id == null || !Number.isFinite(Number(r.folder_id)))
    .map(reqToTreeNode)
  return [...folderRoots, ...rootReqs]
}

export function filterStudioTree(nodes: StudioTreeNode[], q: string): StudioTreeNode[] {
  const needle = q.trim().toLowerCase()
  if (!needle) return nodes
  const out: StudioTreeNode[] = []
  for (const n of nodes) {
    const label = String(n.title || '').toLowerCase()
    const children = Array.isArray(n.children) ? n.children : []
    const nextChildren = filterStudioTree(children, q)
    if (label.includes(needle) || nextChildren.length) {
      out.push({ ...n, children: nextChildren.length ? nextChildren : children })
    }
  }
  return out
}

export function flattenFolderOptions(
  tree: ApiAutoFolderTreeNode[],
  prefix = '',
): { value: number; label: string }[] {
  const out: { value: number; label: string }[] = []
  for (const f of tree) {
    out.push({ value: f.id, label: `${prefix}${f.name}` })
    if (f.children?.length) {
      out.push(...flattenFolderOptions(f.children, `${prefix}  `))
    }
  }
  return out
}

export function findFolderNode(tree: ApiAutoFolderTreeNode[], folderId: number): ApiAutoFolderTreeNode | null {
  for (const n of tree) {
    if (Number(n.id) === folderId) return n
    const hit = findFolderNode(n.children || [], folderId)
    if (hit) return hit
  }
  return null
}

export function collectDescendantFolderIds(node: ApiAutoFolderTreeNode): Set<number> {
  const out = new Set<number>([node.id])
  for (const c of node.children || []) {
    for (const id of collectDescendantFolderIds(c)) out.add(id)
  }
  return out
}

export function requestCountInFolderSubtree(
  folderId: number,
  folderTree: ApiAutoFolderTreeNode[],
  requests: RequestRow[],
) {
  const node = findFolderNode(folderTree, folderId)
  if (!node) return 0
  const ids = collectDescendantFolderIds(node)
  return requests.filter(r => r.folder_id != null && ids.has(Number(r.folder_id))).length
}
