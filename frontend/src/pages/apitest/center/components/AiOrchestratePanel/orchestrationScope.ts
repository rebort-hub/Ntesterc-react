import type { QuickPromptItem } from '@/api/apitest/aiOrchestration'

export type OrchestrationScopeMode = 'none' | 'endpoint' | 'module' | 'tag' | 'prefix'

export interface OrchestrationRequestOption {
  id: number
  folder_id?: number | null
  name: string
  method: string
  path: string
  description?: string
}

export interface OrchestrationFolderOption {
  id: number
  name?: string
}

export interface OrchestrationScope {
  mode: OrchestrationScopeMode
  requestId: number | null
  folderId: number | null
  tagFilter: string
  pathPrefix: string
  requests: OrchestrationRequestOption[]
  folders: OrchestrationFolderOption[]
}

export function createDefaultScope(): OrchestrationScope {
  return {
    mode: 'none',
    requestId: null,
    folderId: null,
    tagFilter: '',
    pathPrefix: '',
    requests: [],
    folders: [],
  }
}

/** 是否已启用范围限定（未启用则走原有全项目逻辑） */
export function isScopeActive(scope: OrchestrationScope): boolean {
  if (scope.mode === 'none') return false
  if (scope.mode === 'endpoint') return !!scope.requestId
  if (scope.mode === 'module') return !!scope.folderId
  if (scope.mode === 'tag') return !!scope.tagFilter.trim()
  if (scope.mode === 'prefix') return !!scope.pathPrefix.trim()
  return false
}

export function formatScopeSummary(scope: OrchestrationScope): string | null {
  if (!isScopeActive(scope)) return null
  if (scope.mode === 'endpoint') {
    const req = scope.requests.find((r) => r.id === scope.requestId)
    return req ? `接口 · ${req.method} ${req.path}` : null
  }
  if (scope.mode === 'module') {
    const folder = scope.folders.find((f) => f.id === scope.folderId)
    const count = scope.requests.filter((r) => r.folder_id === scope.folderId).length
    return folder ? `模块 · ${folder.name}（${count} 个接口）` : null
  }
  if (scope.mode === 'tag') {
    return `Tag · ${scope.tagFilter.trim()}`
  }
  if (scope.mode === 'prefix') {
    return `路径前缀 · ${scope.pathPrefix.trim()}`
  }
  return null
}

export function buildScopeBlock(scope: OrchestrationScope): string {
  const lines = ['<test_scope>']
  lines.push(`- scope_mode: ${scope.mode}`)

  if (scope.mode === 'endpoint') {
    const req = scope.requests.find((r) => r.id === scope.requestId)
    if (!req) {
      lines.push('- error: 未选择接口')
    } else {
      lines.push(`- request_id: ${req.id}`)
      lines.push(`- method: ${req.method}`)
      lines.push(`- path: ${req.path}`)
      lines.push(`- name: ${req.name}`)
      lines.push(
        '- scope_endpoints_json: ' +
          JSON.stringify([{ method: req.method, path: req.path }]),
      )
      lines.push(`- path_exact: ${req.path}`)
    }
  } else if (scope.mode === 'module') {
    const folder = scope.folders.find((f) => f.id === scope.folderId)
    const moduleRequests = scope.requests.filter((r) => r.folder_id === scope.folderId)
    lines.push(`- folder_id: ${scope.folderId ?? ''}`)
    lines.push(`- folder_name: ${folder?.name || ''}`)
    lines.push(`- endpoint_count: ${moduleRequests.length}`)
    lines.push(
      '- scope_endpoints_json: ' +
        JSON.stringify(moduleRequests.map((r) => ({ method: r.method, path: r.path }))),
    )
    if (!moduleRequests.length) {
      lines.push('- error: 该模块下暂无接口')
    }
  } else if (scope.mode === 'tag') {
    const tag = scope.tagFilter.trim()
    lines.push(`- tags: ${tag}`)
    lines.push(`- filter_note: 仅处理 OpenAPI 中 tags 包含「${tag}」的接口`)
  } else if (scope.mode === 'prefix') {
    const prefix = scope.pathPrefix.trim()
    lines.push(`- path_prefix: ${prefix}`)
    lines.push(`- filter_note: 仅处理路径以「${prefix}」开头的接口`)
  }

  lines.push('- constraint: 仅处理上述范围内的接口，禁止处理范围外接口')
  lines.push('</test_scope>')
  return lines.join('\n')
}

export interface ComposedOrchestrationMessage {
  displayText: string
  apiText: string
  scopeLabel: string | null
}

export function composeOrchestrationMessage(
  userText: string,
  scope: OrchestrationScope,
  projectName?: string,
): ComposedOrchestrationMessage {
  let text = userText.trim()
  if (projectName) {
    text = text.replace(/项目/g, `项目「${projectName}」`)
  }
  const scopeLabel = formatScopeSummary(scope)
  if (!isScopeActive(scope)) {
    return { displayText: text, apiText: text, scopeLabel: null }
  }
  return {
    displayText: text,
    apiText: `${buildScopeBlock(scope)}\n\n${text}`,
    scopeLabel,
  }
}

export function validateScopeForPrompt(
  scope: OrchestrationScope,
  _prompt: QuickPromptItem,
): string | null {
  if (!isScopeActive(scope)) return null

  if (scope.mode === 'endpoint') {
    if (!scope.requestId) return '请先选择要测试的接口'
    const req = scope.requests.find((r) => r.id === scope.requestId)
    if (!req) return '所选接口无效'
    return null
  }

  if (scope.mode === 'module') {
    if (!scope.folderId) return '请先选择模块（目录）'
    const count = scope.requests.filter((r) => r.folder_id === scope.folderId).length
    if (!count) return '所选模块下暂无接口，请先维护接口或更换模块'
    return null
  }

  if (scope.mode === 'tag') {
    if (!scope.tagFilter.trim()) return '请输入 OpenAPI Tag'
    return null
  }

  if (scope.mode === 'prefix') {
    if (!scope.pathPrefix.trim()) return '请输入路径前缀'
    return null
  }

  return null
}
