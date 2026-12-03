/** 前端按选中接口构建导出文件（与 server exporters 口径一致） */

export interface ExportHttpRequest {
  id: number
  name: string
  method: string
  url_path: string
  headers?: { key?: string; value?: string }[]
  query?: { key?: string; value?: string }[]
  body_json?: unknown
  body_text?: string
}

export function buildOpenApiSpec(
  projectName: string,
  requests: ExportHttpRequest[],
  baseUrl: string,
): Record<string, unknown> {
  const paths: Record<string, Record<string, unknown>> = {}
  for (const r of requests) {
    let path = r.url_path || '/'
    if (!path.startsWith('/')) path = `/${path}`
    const method = (r.method || 'GET').toLowerCase()
    if (!paths[path]) paths[path] = {}
    const op: Record<string, unknown> = {
      summary: r.name || path,
      responses: { '200': { description: 'OK' } },
    }
    if (['post', 'put', 'patch'].includes(method) && r.body_json != null) {
      op.requestBody = {
        content: {
          'application/json': {
            schema: typeof r.body_json === 'object' ? r.body_json : { type: 'object' },
          },
        },
        required: false,
      }
    }
    paths[path][method] = op
  }
  return {
    openapi: '3.0.0',
    info: { title: projectName || 'API', version: '1.0.0' },
    servers: [{ url: baseUrl.replace(/\/$/, '') }],
    paths,
  }
}

export function buildMarkdownDoc(projectName: string, requests: ExportHttpRequest[]): string {
  const lines = [`# ${projectName || 'API'}`, '']
  for (const r of requests) {
    lines.push(`## ${(r.method || 'GET').toUpperCase()} \`${r.url_path || '/'}\``)
    lines.push('')
    lines.push(`- **名称**: ${r.name || ''}`)
    lines.push('')
  }
  return lines.join('\n')
}

export function buildPostmanCollection(name: string, requests: ExportHttpRequest[]) {
  const items = requests.map((r) => {
    const headers = Array.isArray(r.headers)
      ? r.headers.filter((h) => h?.key).map((h) => ({ key: String(h.key), value: String(h.value ?? '') }))
      : []
    return {
      name: r.name || r.url_path,
      request: {
        method: (r.method || 'GET').toUpperCase(),
        header: headers,
        url: r.url_path || '/',
        body: r.body_text
          ? { mode: 'raw', raw: r.body_text }
          : r.body_json != null
            ? { mode: 'raw', raw: JSON.stringify(r.body_json, null, 2) }
            : undefined,
      },
    }
  })
  return {
    info: {
      name,
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    item: items,
  }
}

export function buildFilteredProjectJson(
  project: { id: number; name: string; description?: string },
  environments: unknown[],
  requests: ExportHttpRequest[],
  collections: { id: number; name: string; steps: unknown[] }[],
) {
  return {
    project,
    environments,
    requests,
    collections,
    format: 'fva_apitest_v1',
  }
}

export function downloadTextFile(filename: string, content: string, mimeType = 'application/json;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}
