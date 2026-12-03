/** 接口数据同步：数据源、任务记录与统计（项目级本地草稿） */

export type DataSourceKind = 'platform' | 'database' | 'other'
export type DataSourceStatus = 'connected' | 'disconnected' | 'unconfigured'
export type SyncTaskStatus = 'success' | 'failed' | 'running'

export interface SyncDataSource {
  id: string
  name: string
  kind: DataSourceKind
  url: string
  status: DataSourceStatus
}

export interface SyncTaskRecord {
  id: string
  title: string
  sourceName: string
  targetName: string
  createdAt: string
  status: SyncTaskStatus
  summary: string
  durationSec: number
  operator: string
}

export interface SyncTrendPoint {
  date: string
  count: number
}

export interface SyncWizardDraft {
  sourceId: string
  targetId: string
  contentTab: 'collection' | 'single' | 'tag'
  checkedKeys: string[]
  conflictStrategy: string
  deleteOrphans: boolean
  syncCases: boolean
  syncDocs: boolean
  syncMock: boolean
  syncScripts: boolean
  syncEnums: boolean
  syncEnv: boolean
  scheduleEnabled: boolean
  tagFilter: string
  remark: string
}

export interface ApiSyncDraft {
  dataSources: SyncDataSource[]
  taskRecords: SyncTaskRecord[]
  trend7d: SyncTrendPoint[]
  wizard: SyncWizardDraft
}

export const CURRENT_PROJECT_SOURCE_ID = 'current_project'

export const CURRENT_PROJECT_SOURCE: SyncDataSource = {
  id: CURRENT_PROJECT_SOURCE_ID,
  name: '当前项目',
  kind: 'platform',
  url: '',
  status: 'connected',
}

const LS_PREFIX = 'apitest-sync-draft:'

export function defaultWizard(): SyncWizardDraft {
  return {
    sourceId: CURRENT_PROJECT_SOURCE_ID,
    targetId: '',
    contentTab: 'collection',
    checkedKeys: [],
    conflictStrategy: 'source_wins',
    deleteOrphans: false,
    syncCases: true,
    syncDocs: true,
    syncMock: true,
    syncScripts: true,
    syncEnums: true,
    syncEnv: false,
    scheduleEnabled: false,
    tagFilter: '',
    remark: '',
  }
}

function seedTrend(): SyncTrendPoint[] {
  const days = ['05-13', '05-14', '05-15', '05-16', '05-17', '05-18', '05-19']
  const counts = [12, 18, 15, 22, 28, 20, 36]
  return days.map((date, i) => ({ date, count: counts[i] }))
}

export function emptySyncDraft(): ApiSyncDraft {
  return {
    dataSources: [],
    taskRecords: [],
    trend7d: seedTrend(),
    wizard: defaultWizard(),
  }
}

export function loadSyncDraft(projectId: number): ApiSyncDraft {
  try {
    const raw = localStorage.getItem(`${LS_PREFIX}${projectId}`)
    if (!raw) return emptySyncDraft()
    const j = JSON.parse(raw) as ApiSyncDraft
    return {
      dataSources: Array.isArray(j.dataSources) ? j.dataSources : [],
      taskRecords: Array.isArray(j.taskRecords) ? j.taskRecords : [],
      trend7d: j.trend7d?.length ? j.trend7d : seedTrend(),
      wizard: { ...defaultWizard(), ...j.wizard },
    }
  } catch {
    return emptySyncDraft()
  }
}

export function saveSyncDraft(projectId: number, draft: ApiSyncDraft) {
  try {
    localStorage.setItem(`${LS_PREFIX}${projectId}`, JSON.stringify(draft))
  } catch {
    /* quota */
  }
}

export function kindLabel(k: DataSourceKind): string {
  const m: Record<DataSourceKind, string> = {
    platform: '接口平台',
    database: '数据库',
    other: '其他',
  }
  return m[k] || k
}

export function statusLabel(s: DataSourceStatus): string {
  const m: Record<DataSourceStatus, string> = {
    connected: '已连接',
    disconnected: '未连接',
    unconfigured: '未配置',
  }
  return m[s] || s
}

export function statusTagType(s: DataSourceStatus): 'success' | 'warning' | 'neutral' {
  if (s === 'connected') return 'success'
  if (s === 'disconnected') return 'warning'
  return 'neutral'
}

export function taskStatusTag(s: SyncTaskStatus): 'success' | 'danger' | 'warning' {
  if (s === 'success') return 'success'
  if (s === 'failed') return 'danger'
  return 'warning'
}
