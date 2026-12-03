/** 接口导出任务历史（本地持久化） */

export type ExportFormatKey = 'postman' | 'openapi' | 'markdown' | 'project_json' | 'apifox' | 'har'
export type ExportContentMode = 'collection' | 'tag' | 'status'
export type ExportTaskStatus = 'success' | 'failed' | 'running'

export interface ExportTaskRecord {
  id: string
  name: string
  status: ExportTaskStatus
  createdAt: string
  format: ExportFormatKey
  collectionCount: number
  requestCount: number
  message?: string
  error?: string
}

export interface ExportWizardSettings {
  baseUrl: string
  includeEnv: boolean
  includeExamples: boolean
  prettyJson: boolean
}

export const EXPORT_FORMAT_META: { key: ExportFormatKey; label: string; desc: string; ext: string }[] = [
  { key: 'postman', label: 'Postman Collection', desc: 'v2.1 JSON', ext: '.json' },
  { key: 'openapi', label: 'OpenAPI 3.0', desc: 'JSON 规范', ext: '.json' },
  { key: 'apifox', label: 'Apifox', desc: '项目 JSON 兼容包', ext: '.json' },
  { key: 'markdown', label: 'Markdown', desc: '接口文档', ext: '.md' },
  { key: 'project_json', label: '项目 JSON', desc: '全量结构导出', ext: '.json' },
  { key: 'har', label: 'HAR', desc: '即将支持', ext: '.har' },
]

export function defaultExportSettings(): ExportWizardSettings {
  return {
    baseUrl: 'https://api.test.demo.com',
    includeEnv: true,
    includeExamples: false,
    prettyJson: true,
  }
}

function listKey(projectId: number) {
  return `api-auto-export-tasks:v1:${projectId}`
}

export function loadExportTasks(projectId: number): ExportTaskRecord[] {
  try {
    const raw = localStorage.getItem(listKey(projectId))
    if (!raw) return []
    const list = JSON.parse(raw) as ExportTaskRecord[]
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function saveExportTasks(projectId: number, tasks: ExportTaskRecord[]) {
  try {
    localStorage.setItem(listKey(projectId), JSON.stringify(tasks.slice(0, 100)))
  } catch {
    /* ignore */
  }
}

export function newExportTaskId() {
  return `exp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function formatLabel(key: ExportFormatKey) {
  return EXPORT_FORMAT_META.find((f) => f.key === key)?.label || key
}

export function exportTaskStatusLabel(status: ExportTaskStatus) {
  if (status === 'success') return '导出成功'
  if (status === 'failed') return '导出失败'
  return '进行中'
}

export function exportTaskStatusTone(status: ExportTaskStatus): 'secondary' | 'danger' | 'warning' {
  if (status === 'success') return 'secondary'
  if (status === 'failed') return 'danger'
  return 'warning'
}
