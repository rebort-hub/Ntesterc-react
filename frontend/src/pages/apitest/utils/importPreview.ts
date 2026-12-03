/** 客户端解析导入文件 */

export interface ImportPreviewRow {
  name: string
  method: string
  path: string
  folder?: string
}

function resolveFolderLabel(tags: unknown): string {
  if (!Array.isArray(tags)) return '—'
  const cleaned = tags.map((t) => String(t).trim()).filter(Boolean)
  if (!cleaned.length) return '—'
  const slashTags = cleaned.filter((t) => t.includes('/'))
  if (slashTags.length) {
    const best = slashTags.reduce((a, b) => (b.split('/').length >= a.split('/').length ? b : a))
    return best.split('/').filter(Boolean).join(' / ')
  }
  return cleaned.join(' / ')
}

export function isOpenApiYamlText(text: string): boolean {
  const t = text.trim()
  if (!t) return false
  if (t.startsWith('{')) return false
  return t.startsWith('openapi:') || t.startsWith('swagger:') || /\npaths:\s*$/m.test(t) || t.includes('\nopenapi:')
}

export function countYamlOperations(text: string): number {
  return (text.match(/^\s{4,}(get|post|put|patch|delete|head|options):\s*$/gim) || []).length
}

export function previewFromDocument(method: string, doc: unknown): { count: number; rows: ImportPreviewRow[] } {
  if (!doc || typeof doc !== 'object') return { count: 0, rows: [] }
  const m = method.toLowerCase()
  if (m === 'postman') return previewPostman(doc as Record<string, unknown>)
  return previewOpenapiLike(doc as Record<string, unknown>)
}

function previewPostman(col: Record<string, unknown>) {
  const rows: ImportPreviewRow[] = []
  const walk = (items: unknown, prefix = '') => {
    if (!Array.isArray(items)) return
    for (const it of items) {
      if (!it || typeof it !== 'object') continue
      const node = it as Record<string, unknown>
      if (Array.isArray(node.item)) {
        walk(node.item, `${prefix}${String(node.name || '')}/`)
        continue
      }
      const req = node.request as Record<string, unknown> | undefined
      if (!req) continue
      const method = String(req.method || 'GET').toUpperCase()
      const url = req.url
      let path = '/'
      if (typeof url === 'string') path = url
      else if (url && typeof url === 'object') {
        const u = url as Record<string, unknown>
        const raw = u.raw ?? u.path
        path = Array.isArray(raw) ? `/${raw.join('/')}` : String(raw || '/')
      }
      rows.push({
        name: String(node.name || path),
        method,
        path: path.startsWith('http') ? tryPathFromUrl(path) : path,
        folder: prefix.replace(/\/$/, '').replace(/\//g, ' / ') || '—',
      })
    }
  }
  walk(col.item)
  return { count: rows.length, rows: rows.slice(0, 200) }
}

function previewOpenapiLike(spec: Record<string, unknown>) {
  const rows: ImportPreviewRow[] = []
  const paths = spec.paths
  if (!paths || typeof paths !== 'object') return { count: 0, rows: [] }
  for (const [path, methods] of Object.entries(paths as Record<string, unknown>)) {
    if (!methods || typeof methods !== 'object') continue
    for (const [method, op] of Object.entries(methods as Record<string, unknown>)) {
      if (['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].includes(method.toLowerCase())) {
        const o = op as Record<string, unknown>
        rows.push({
          name: String(o?.summary || o?.operationId || `${method.toUpperCase()} ${path}`),
          method: method.toUpperCase(),
          path,
          folder: resolveFolderLabel(o?.tags),
        })
      }
    }
  }
  return { count: rows.length, rows: rows.slice(0, 200) }
}

function tryPathFromUrl(url: string) {
  try {
    return new URL(url).pathname || '/'
  } catch {
    return url
  }
}

export function detectFormatFromJson(doc: Record<string, unknown>): string {
  if (doc.info && typeof doc.info === 'object' && 'schema' in (doc.info as object)) return 'postman'
  if (doc.openapi || doc.swagger) return 'swagger'
  if (doc.apifoxProject || doc.apiCollection) return 'apifox'
  if (Array.isArray(doc) && doc.length && (doc[0] as Record<string, unknown>)?.path) return 'yapi'
  return 'custom'
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
