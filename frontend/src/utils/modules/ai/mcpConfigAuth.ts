type McpServerConfig = Record<string, unknown> & {
  headers?: Record<string, string>
  apiKey?: string
}

function parseConfig(configJson: string): { mcpServers?: Record<string, McpServerConfig> } | null {
  if (!configJson.trim()) return null
  try {
    const parsed = JSON.parse(configJson) as { mcpServers?: Record<string, McpServerConfig> }
    if (!parsed || typeof parsed !== 'object') return null
    return parsed
  } catch {
    return null
  }
}

function firstServerConfig(parsed: { mcpServers?: Record<string, McpServerConfig> }): McpServerConfig | null {
  const servers = parsed.mcpServers
  if (!servers || typeof servers !== 'object') return null
  const first = Object.values(servers)[0]
  return first && typeof first === 'object' ? first : null
}

/** 从 MCP 配置 JSON 中提取鉴权 Token（Authorization / apiKey） */
export function extractMcpAuthToken(configJson: string): string {
  const parsed = parseConfig(configJson)
  if (!parsed) return ''
  const server = firstServerConfig(parsed)
  if (!server) return ''

  const headers = server.headers
  if (headers && typeof headers === 'object') {
    const auth =
      headers.Authorization ||
      headers.authorization ||
      headers['X-API-Key'] ||
      headers['x-api-key']
    if (auth) {
      return String(auth).replace(/^Bearer\s+/i, '').trim()
    }
  }

  const apiKey = server.apiKey || (server as { api_key?: string }).api_key
  return apiKey ? String(apiKey).replace(/^Bearer\s+/i, '').trim() : ''
}

/** 将鉴权 Token 合并进 MCP 配置 JSON（写入首个 mcpServer 的 headers.Authorization） */
export function mergeMcpAuthToken(configJson: string, token: string): string {
  const trimmed = token.trim()
  let parsed = parseConfig(configJson)
  if (!parsed) {
    parsed = { mcpServers: {} }
  }
  if (!parsed.mcpServers || typeof parsed.mcpServers !== 'object') {
    parsed.mcpServers = {}
  }

  const serverNames = Object.keys(parsed.mcpServers)
  const targetName = serverNames[0] || 'default'
  if (!serverNames.length) {
    parsed.mcpServers[targetName] = { url: '' }
  }

  const server = parsed.mcpServers[targetName]
  if (!server || typeof server !== 'object') {
    parsed.mcpServers[targetName] = {}
  }

  const target = parsed.mcpServers[targetName] as McpServerConfig
  const headers = { ...(target.headers || {}) }

  if (trimmed) {
    headers.Authorization = trimmed.startsWith('Bearer ') ? trimmed : `Bearer ${trimmed}`
    delete target.apiKey
    delete (target as { api_key?: string }).api_key
  } else {
    delete headers.Authorization
    delete headers.authorization
    delete headers['X-API-Key']
    delete headers['x-api-key']
  }

  if (Object.keys(headers).length) {
    target.headers = headers
  } else {
    delete target.headers
  }

  return JSON.stringify(parsed, null, 2)
}

export const MCP_CONFIG_AUTH_HINT =
  '需要鉴权的 MCP 请在下方填写 Token，或直接在配置 JSON 的 headers 中设置 Authorization / X-API-Key / apiKey。本地 Playwright 等无需平台登录 Token。'
