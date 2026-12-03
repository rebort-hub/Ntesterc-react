import type { ComponentType } from 'react'
import {
  IconApi,
  IconChartBar,
  IconCloudUpload,
  IconCode,
  IconDownload,
  IconFolder,
  IconKey,
  IconLink,
  IconList,
  IconLock,
  IconPlayerPlay,
  IconRefresh,
  IconServer,
  IconSettings,
  IconShare,
  IconShieldCheck,
  IconTool,
  IconWorld,
} from '@tabler/icons-react'

export const PROJECT_ID_STORAGE_KEY = 'apitest-project-id'

export const KPI_ITEMS = [
  { key: 'requests' as const, label: '接口数' },
  { key: 'test_cases' as const, label: '用例数' },
  { key: 'collections' as const, label: '集合数' },
  { key: 'environments' as const, label: '环境数' },
  { key: 'auth_profiles' as const, label: '鉴权配置' },
]


export const DASHBOARD_KPI_ITEMS = [
  { key: 'folders' as const, label: '字段数', color: 'blue' as const },
  { key: 'requests' as const, label: '接口数', color: 'green' as const },
  { key: 'test_cases' as const, label: '用例数', color: 'purple' as const },
  { key: 'collections' as const, label: '集合数', color: 'orange' as const },
  { key: 'environments' as const, label: '环境数', color: 'cyan' as const },
  { key: 'auth_profiles' as const, label: '鉴权配置', color: 'amber' as const },
]

export type WorkbenchTabKey =
  | 'studio'
  | 'cases'
  | 'env'
  | 'auth'
  | 'col'
  | 'reports'
  | 'runs'
  | 'import'
  | 'swurl'
  | 'global'
  | 'export'
  | 'builtins'
  | 'jp'
  | 'enc'
  | 'external'
  | 'sync'
  | 'distributed'
  | 'batch'
  | 'portal'
  | 'extension'
  | 'service_profile'
  | 'governance'

export interface WorkbenchTabItem {
  key: WorkbenchTabKey
  label: string
  icon: ComponentType<{ size?: number; className?: string }>
  description: string
}

export const WORKBENCH_TABS: WorkbenchTabItem[] = [
  { key: 'studio', label: '接口测试', icon: IconApi, description: 'HTTP 接口调试 Studio' },
  { key: 'cases', label: '接口用例', icon: IconList, description: '接口用例管理与执行' },
  { key: 'env', label: '环境', icon: IconSettings, description: '运行环境与变量' },
  { key: 'auth', label: '鉴权', icon: IconKey, description: '鉴权配置与关联接口' },
  { key: 'col', label: '接口集合', icon: IconFolder, description: '场景集合编排与执行' },
  { key: 'reports', label: '接口报告', icon: IconChartBar, description: '集合执行报告' },
  { key: 'runs', label: '执行记录', icon: IconList, description: '单次与集合执行日志' },
  { key: 'governance', label: '发布治理', icon: IconShieldCheck, description: '草稿/审核/已发布 发布流转' },
  { key: 'batch', label: '批量回归', icon: IconPlayerPlay, description: '批量作业与多环境执行计划' },
  { key: 'import', label: '接口导入', icon: IconCloudUpload, description: 'OpenAPI / Postman 导入' },
  { key: 'swurl', label: 'Swagger URL', icon: IconLink, description: '从 Swagger 地址拉取导入' },
  { key: 'global', label: '全局参数', icon: IconSettings, description: '项目级全局变量' },
  { key: 'export', label: '接口导出', icon: IconDownload, description: '导出项目接口数据' },
  { key: 'builtins', label: '内置函数', icon: IconTool, description: '脚本内置函数参考' },
  { key: 'jp', label: 'JSONPath', icon: IconCode, description: 'JSONPath 试算工具' },
  { key: 'enc', label: '加密接口调通', icon: IconLock, description: '加密网关协议调试' },
  { key: 'external', label: '外部服务调用', icon: IconShare, description: '外部 HTTP 服务调用' },
  { key: 'sync', label: '接口数据同步', icon: IconRefresh, description: '同步到 Apipost 等目标' },
  { key: 'distributed', label: '分布式节点', icon: IconServer, description: 'Master-Slave 压测与执行节点' },
  { key: 'extension', label: '扩展动作', icon: IconTool, description: 'ExtensionAction 项目级扩展' },
  { key: 'service_profile', label: '服务环境', icon: IconWorld, description: 'DB/Redis 连接配置' },
  { key: 'portal', label: '源码覆盖率', icon: IconChartBar, description: 'WebPortal JaCoCo/Sonar 覆盖率' },
]

export const ENV_GROUP_OPTIONS = [
  { id: 'test', label: '测试', value: 'test' },
  { id: 'staging', label: '预发', value: 'staging' },
  { id: 'prod', label: '生产', value: 'prod' },
]

export const CASE_STATUS_OPTIONS = [
  { id: 'enabled', label: '启用', value: 'enabled' },
  { id: 'disabled', label: '禁用', value: 'disabled' },
  { id: 'draft', label: '草稿', value: 'draft' },
] as const

export function caseStatusLabel(status?: string | null): string {
  const raw = String(status || 'draft').toLowerCase()
  const hit = CASE_STATUS_OPTIONS.find((o) => o.value === raw)
  return hit?.label ?? raw
}

export type StatusTagColor = 'primary' | 'secondary' | 'warning' | 'danger' | 'neutral'

export function caseStatusTone(status?: string | null): StatusTagColor {
  const raw = String(status || 'draft').toLowerCase()
  if (raw === 'enabled' || raw === 'published' || raw === 'active') return 'secondary'
  if (raw === 'disabled') return 'danger'
  if (raw === 'draft') return 'warning'
  return 'primary'
}

export const COLLECTION_STATUS_OPTIONS = [
  { id: 'draft', label: '草稿', value: 'draft' },
  { id: 'published', label: '启用', value: 'published' },
  { id: 'disabled', label: '停用', value: 'disabled' },
  { id: 'deprecated', label: '已废弃', value: 'deprecated' },
] as const

export function collectionStatusLabel(status?: string | null): string {
  const raw = String(status || 'draft').toLowerCase()
  if (raw === 'published' || raw === 'active' || raw === 'enabled') return '启用'
  if (raw === 'disabled') return '停用'
  if (raw === 'deprecated') return '已废弃'
  if (raw === 'draft') return '草稿'
  const hit = COLLECTION_STATUS_OPTIONS.find((o) => o.value === raw)
  return hit?.label ?? raw
}

export function collectionStatusTone(status?: string | null): StatusTagColor {
  const raw = String(status || 'draft').toLowerCase()
  if (raw === 'published' || raw === 'active' || raw === 'enabled') return 'secondary'
  if (raw === 'disabled') return 'danger'
  if (raw === 'deprecated' || raw === 'draft') return 'warning'
  return 'primary'
}

export const GOVERNANCE_STATUS_OPTIONS = [
  { id: 'draft', label: '草稿', value: 'draft' },
  { id: 'in_review', label: '审核中', value: 'in_review' },
  { id: 'active', label: '已发布', value: 'active' },
  { id: 'deprecated', label: '已废弃', value: 'deprecated' },
] as const

export type GovernanceStatus = (typeof GOVERNANCE_STATUS_OPTIONS)[number]['value']

export function normalizeGovernanceStatus(status?: string | null): GovernanceStatus | string {
  const raw = String(status || 'draft').toLowerCase()
  if (raw === 'archived') return 'deprecated'
  if (raw === 'published' || raw === 'enabled') return 'active'
  if (GOVERNANCE_STATUS_OPTIONS.some((o) => o.value === raw)) return raw as GovernanceStatus
  return raw
}


export function isGovernancePublished(status?: string | null): boolean {
  return normalizeGovernanceStatus(status) === 'active'
}

export function governanceStatusLabel(status?: string | null): string {
  const raw = String(status || 'draft').toLowerCase()
  const normalized = normalizeGovernanceStatus(status)
  const hit = GOVERNANCE_STATUS_OPTIONS.find((o) => o.value === normalized)
  if (hit) return hit.label
  const collectionLabel = collectionStatusLabel(raw)
  if (collectionLabel !== raw) return collectionLabel
  const caseLabel = caseStatusLabel(raw)
  if (caseLabel !== raw) return caseLabel
  return String(raw || '—')
}

export function governanceStatusTone(status?: string | null): StatusTagColor {
  const raw = String(status || 'draft').toLowerCase()
  const normalized = normalizeGovernanceStatus(status)
  if (normalized === 'active') return 'secondary'
  if (normalized === 'in_review') return 'primary'
  if (normalized === 'deprecated') return 'warning'
  if (normalized === 'draft') return 'neutral'
  if (raw === 'disabled') return 'danger'
  return collectionStatusTone(raw)
}

export const HTTP_METHOD_OPTIONS = [
  { id: 'GET', label: 'GET', value: 'GET' },
  { id: 'POST', label: 'POST', value: 'POST' },
  { id: 'PUT', label: 'PUT', value: 'PUT' },
  { id: 'PATCH', label: 'PATCH', value: 'PATCH' },
  { id: 'DELETE', label: 'DELETE', value: 'DELETE' },
  { id: 'HEAD', label: 'HEAD', value: 'HEAD' },
  { id: 'OPTIONS', label: 'OPTIONS', value: 'OPTIONS' },
]

export const BODY_TYPE_OPTIONS = [
  { id: 'none', label: 'none', value: 'none' },
  { id: 'json', label: 'json', value: 'json' },
  { id: 'form', label: 'form', value: 'form' },
  { id: 'raw', label: 'raw', value: 'raw' },
]

export const AUTH_TYPE_OPTIONS = [
  { id: 'bearer', label: 'Bearer Token', value: 'bearer' },
  { id: 'basic', label: 'Basic Auth', value: 'basic' },
  { id: 'apikey', label: 'API Key', value: 'apikey' },
  { id: 'digest', label: 'Digest', value: 'digest' },
  { id: 'oauth2', label: 'OAuth2.0', value: 'oauth2' },
  { id: 'jwt', label: 'JWT', value: 'jwt' },
  { id: 'custom', label: '自定义', value: 'custom' },
  { id: 'none', label: '无鉴权', value: 'none' },
]

export function isWorkbenchTabKey(value: string | null | undefined): value is WorkbenchTabKey {
  return WORKBENCH_TABS.some((tab) => tab.key === value)
}
