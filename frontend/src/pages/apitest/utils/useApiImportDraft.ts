/** 接口导入任务历史（本地持久化） */

export type ImportMethodKey =
  | 'postman'
  | 'swagger'
  | 'apifox'
  | 'curl'
  | 'har'
  | 'yapi'
  | 'custom'

export type ImportTaskStatus = 'success' | 'failed' | 'running'

export type ImportMode = 'append' | 'overwrite' | 'skip'

export interface ImportTaskRecord {
  id: string
  name: string
  method: ImportMethodKey
  status: ImportTaskStatus
  createdAt: string
  fileName?: string
  apiCount?: number
  message?: string
}

export interface ImportWizardSettings {
  targetCollectionId: number | null
  folderId: number | null
  importMode: ImportMode
  dedupeRule: string
  importCases: boolean
  importEnv: boolean
  importGlobal: boolean
  smartTypes: boolean
}

export function defaultImportSettings(): ImportWizardSettings {
  return {
    targetCollectionId: null,
    folderId: null,
    importMode: 'append',
    dedupeRule: 'method_url',
    importCases: true,
    importEnv: true,
    importGlobal: false,
    smartTypes: true,
  }
}

function listKey(projectId: number) {
  return `api-auto-import-tasks:v1:${projectId}`
}

export function loadImportTasks(projectId: number): ImportTaskRecord[] {
  try {
    const raw = localStorage.getItem(listKey(projectId))
    if (!raw) return []
    const list = JSON.parse(raw) as ImportTaskRecord[]
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function saveImportTasks(projectId: number, tasks: ImportTaskRecord[]) {
  try {
    localStorage.setItem(listKey(projectId), JSON.stringify(tasks.slice(0, 100)))
  } catch {
    /* ignore */
  }
}

export function newTaskId() {
  return `imp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export const IMPORT_METHOD_META: {
  key: ImportMethodKey
  label: string
  desc: string
  exts: string
}[] = [
  { key: 'postman', label: 'Postman Collection', desc: '支持 v2.0 / v2.1', exts: '.json' },
  { key: 'swagger', label: 'Swagger / OpenAPI', desc: 'JSON / YAML 或在线地址', exts: '.json,.yaml,.yml' },
  { key: 'apifox', label: 'Apifox', desc: 'Apifox 导出 JSON', exts: '.json' },
  { key: 'curl', label: 'Curl', desc: '解析 Curl 命令', exts: '.txt' },
  { key: 'har', label: 'HAR 文件', desc: '浏览器导出', exts: '.har,.json' },
  { key: 'yapi', label: 'YApi / RAP2', desc: '平台导出 JSON', exts: '.json' },
  { key: 'custom', label: '自定义 JSON', desc: 'OpenAPI 兼容结构', exts: '.json' },
]

export function importModeLabel(mode: string) {
  const map: Record<string, string> = {
    append: '追加到现有',
    overwrite: '覆盖已有',
    skip: '跳过已存在',
  }
  return map[mode] || mode
}

export function taskStatusLabel(status: string) {
  if (status === 'success') return '导入成功'
  if (status === 'failed') return '导入失败'
  return '进行中'
}

export function taskStatusTone(status: string): 'secondary' | 'danger' | 'warning' {
  if (status === 'success') return 'secondary'
  if (status === 'failed') return 'danger'
  return 'warning'
}
