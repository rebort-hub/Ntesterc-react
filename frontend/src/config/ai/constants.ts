export const MCP_TYPE_OPTIONS = [
  { label: 'sse', value: 'sse' },
  { label: 'stdio', value: 'stdio' },
  { label: 'http', value: 'http' },
]

export const MCP_CATEGORY_OPTIONS = [
  '浏览器自动化',
  '搜索工具',
  '交流协作',
  '开发者工具',
  '娱乐和多媒体',
  '文件系统',
  '其他',
].map((v) => ({ label: v, value: v }))

export const AGENT_FAVORITE_PREF_KEY = 'agent_square_favorite_ids'

export const AGENT_CATEGORIES = [
  { id: 'sales', label: '销售模拟' },
  { id: 'marketing', label: '营销助手' },
  { id: 'cs', label: '客服训练' },
  { id: 'manufacturing', label: '生产制造' },
  { id: 'internal', label: '内部协同' },
]

export const BUILTIN_RAGFLOW_MCP_URL = 'http://127.0.0.1:9024/mcp'
