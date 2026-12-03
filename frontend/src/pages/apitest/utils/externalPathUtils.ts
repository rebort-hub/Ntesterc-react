/** 外部服务：路径变量解析与 URL 拼装 */

export interface PathVarRow {
  key: string
  type: string
  value: string
  description: string
  enabled?: boolean
}

const PATH_VAR_RE = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g

export function extractPathVarNames(path: string): string[] {
  const names: string[] = []
  let m: RegExpExecArray | null
  const re = new RegExp(PATH_VAR_RE.source, 'g')
  while ((m = re.exec(path))) {
    if (!names.includes(m[1])) names.push(m[1])
  }
  return names
}

export function syncPathVarsFromPath(path: string, existing: PathVarRow[]): PathVarRow[] {
  const names = extractPathVarNames(path)
  const byKey = new Map(existing.map((r) => [r.key, r]))
  return names.map((key) => {
    const prev = byKey.get(key)
    return (
      prev ?? {
        key,
        type: 'string',
        value: key === 'userId' ? '1001' : '',
        description: key === 'userId' ? '用户ID' : '',
      }
    )
  })
}

export function expandTemplate(template: string, vars: Record<string, string>): string {
  let s = template
  s = s.replace(/\{\{\s*\$uuid\s*\}\}/gi, () => crypto.randomUUID())
  s = s.replace(/\{\{\s*uuid\s*\(\s*\)\s*\}\}/gi, () => crypto.randomUUID())
  s = s.replace(PATH_VAR_RE, (_, key: string) => vars[key] ?? '')
  return s
}

export function buildFullUrl(
  baseUrl: string,
  path: string,
  pathVars: PathVarRow[],
  queryParams: PathVarRow[],
): string {
  const varMap: Record<string, string> = {}
  for (const v of pathVars) varMap[v.key] = v.value
  const base = baseUrl.replace(/\/$/, '')
  let p = expandTemplate(path.startsWith('/') ? path : `/${path}`, varMap)
  const q = queryParams
    .filter((r) => r.key && r.enabled !== false)
    .map(
      (r) =>
        `${encodeURIComponent(r.key)}=${encodeURIComponent(expandTemplate(r.value, varMap))}`,
    )
  if (q.length) p += (p.includes('?') ? '&' : '?') + q.join('&')
  return `${base}${p}`
}
