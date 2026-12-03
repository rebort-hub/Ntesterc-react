import Tag from '@ntestercui/Tag'

export const SELECT_OPTIONS_PAGE_SIZE = 100


export const PROJECT_TEST_CASE_PROJECT_ID_STORAGE_KEY = 'project_test_case_project_id'

export function readProjectTestCaseProjectId(): number | undefined {
  const stored = Number(sessionStorage.getItem(PROJECT_TEST_CASE_PROJECT_ID_STORAGE_KEY) || '')
  return Number.isFinite(stored) && stored > 0 ? stored : undefined
}

export function writeProjectTestCaseProjectId(id: number | undefined) {
  if (id != null && id > 0) {
    sessionStorage.setItem(PROJECT_TEST_CASE_PROJECT_ID_STORAGE_KEY, String(id))
    return
  }
  sessionStorage.removeItem(PROJECT_TEST_CASE_PROJECT_ID_STORAGE_KEY)
}

export const FLAT_CRUD_PAGE_OPTS = {
  enableBatchPatch: false,
  patchStatusApi: undefined as undefined,
}

export const PRIORITY_OPTIONS = [
  { id: 'P0', label: 'P0', value: 'P0' },
  { id: 'P1', label: 'P1', value: 'P1' },
  { id: 'P2', label: 'P2', value: 'P2' },
  { id: 'P3', label: 'P3', value: 'P3' },
]

export const PROJECT_STATUS_OPTIONS = [
  { id: 'planning', label: '规划中', value: 'planning' },
  { id: 'active', label: '进行中', value: 'active' },
  { id: 'archived', label: '已归档', value: 'archived' },
]

export const REQUIREMENT_TYPE_OPTIONS = [
  { id: 'epic', label: 'Epic', value: 'epic' },
  { id: 'story', label: '用户故事', value: 'story' },
  { id: 'task', label: '任务', value: 'task' },
  { id: 'functional', label: '功能需求', value: 'functional' },
]

export const REQUIREMENT_STATUS_OPTIONS = [
  { id: 'draft', label: '草稿', value: 'draft' },
  { id: 'review', label: '评审中', value: 'review' },
  { id: 'approved', label: '已通过', value: 'approved' },
  { id: 'in_progress', label: '进行中', value: 'in_progress' },
  { id: 'done', label: '已完成', value: 'done' },
  { id: 'rejected', label: '已拒绝', value: 'rejected' },
]

export const ITERATION_STATUS_OPTIONS = [
  { id: 'planned', label: '未开始', value: 'planned' },
  { id: 'active', label: '进行中', value: 'active' },
  { id: 'completed', label: '已完成', value: 'completed' },
]

export const TASK_STATUS_OPTIONS = [
  { id: 'todo', label: '待处理', value: 'todo' },
  { id: 'in_progress', label: '进行中', value: 'in_progress' },
  { id: 'review', label: '待验证', value: 'review' },
  { id: 'done', label: '已完成', value: 'done' },
  { id: 'blocked', label: '已阻塞', value: 'blocked' },
]

export const VERSION_STATUS_OPTIONS = [
  { id: 'draft', label: '草稿', value: 'draft' },
  { id: 'released', label: '已发布', value: 'released' },
  { id: 'deprecated', label: '已废弃', value: 'deprecated' },
]

export const DEFECT_SEVERITY_OPTIONS = [
  { id: 'blocker', label: '阻塞', value: 'blocker' },
  { id: 'critical', label: '严重', value: 'critical' },
  { id: 'major', label: '一般', value: 'major' },
  { id: 'minor', label: '次要', value: 'minor' },
  { id: 'trivial', label: '轻微', value: 'trivial' },
]

export const DEFECT_STATUS_OPTIONS = [
  { id: 'open', label: '新建', value: 'open' },
  { id: 'confirmed', label: '已指派', value: 'confirmed' },
  { id: 'in_progress', label: '处理中', value: 'in_progress' },
  { id: 'fixed', label: '已修复', value: 'fixed' },
  { id: 'verified', label: '已验证', value: 'verified' },
  { id: 'closed', label: '已关闭', value: 'closed' },
  { id: 'reopened', label: '重新打开', value: 'reopened' },
]

export const CASE_TYPE_OPTIONS = [
  { id: 'functional', label: '功能', value: 'functional' },
  { id: 'api', label: '接口', value: 'api' },
  { id: 'ui', label: 'UI', value: 'ui' },
  { id: 'performance', label: '性能', value: 'performance' },
]

export const CASE_STATUS_OPTIONS = [
  { id: 'draft', label: '草稿', value: 'draft' },
  { id: 'review', label: '评审中', value: 'review' },
  { id: 'approved', label: '已通过', value: 'approved' },
  { id: 'deprecated', label: '已废弃', value: 'deprecated' },
]

export const AUTOMATION_STATUS_OPTIONS = [
  { id: 'manual', label: '手工', value: 'manual' },
  { id: 'semi_auto', label: '半自动', value: 'semi_auto' },
  { id: 'full_auto', label: '全自动', value: 'full_auto' },
]

export const PLAN_STATUS_OPTIONS = [
  { id: 'draft', label: '草稿', value: 'draft' },
  { id: 'active', label: '进行中', value: 'active' },
  { id: 'completed', label: '已完成', value: 'completed' },
  { id: 'archived', label: '已归档', value: 'archived' },
]

export const STATUS_OPTIONS = [
  { id: '0', label: '启用', value: '0' },
  { id: '1', label: '停用', value: '1' },
]

export function labelOf(options: { label: string; value: string }[], value?: string) {
  return options.find((item) => item.value === value)?.label ?? value ?? '-'
}

export function renderOptionLabel(options: { label: string; value: string }[], value?: string) {
  return labelOf(options, value)
}

type TagColor = 'primary' | 'secondary' | 'warning' | 'danger' | 'neutral'

const PRIORITY_TAG_COLORS: Record<string, TagColor> = {
  P0: 'danger',
  P1: 'warning',
  P2: 'primary',
  P3: 'neutral',
}

const TASK_STATUS_TAG_COLORS: Record<string, TagColor> = {
  todo: 'warning',
  in_progress: 'primary',
  review: 'secondary',
  done: 'secondary',
  blocked: 'danger',
}

const DEFECT_STATUS_TAG_COLORS: Record<string, TagColor> = {
  open: 'neutral',
  confirmed: 'primary',
  in_progress: 'primary',
  fixed: 'secondary',
  verified: 'secondary',
  closed: 'neutral',
  reopened: 'warning',
}

const DEFECT_SEVERITY_TAG_COLORS: Record<string, TagColor> = {
  blocker: 'danger',
  critical: 'danger',
  major: 'warning',
  minor: 'primary',
  trivial: 'neutral',
}

export function renderEnumTag(
  options: { label: string; value: string }[],
  value?: string,
  color: TagColor = 'primary',
) {
  if (!value) return '-'
  return (
    <Tag size="sm" bordered colors={color}>
      {labelOf(options, value)}
    </Tag>
  )
}

export function renderPriorityTag(priority?: string) {
  if (!priority) return '-'
  return (
    <Tag size="sm" bordered colors={PRIORITY_TAG_COLORS[priority] ?? 'neutral'}>
      {priority}
    </Tag>
  )
}

export function renderTaskStatusTag(status?: string) {
  if (!status) return '-'
  return (
    <Tag size="sm" bordered colors={TASK_STATUS_TAG_COLORS[status] ?? 'neutral'}>
      {labelOf(TASK_STATUS_OPTIONS, status)}
    </Tag>
  )
}

export function renderDefectStatusTag(status?: string) {
  if (!status) return '-'
  return (
    <Tag size="sm" bordered colors={DEFECT_STATUS_TAG_COLORS[status] ?? 'neutral'}>
      {labelOf(DEFECT_STATUS_OPTIONS, status)}
    </Tag>
  )
}

export function renderDefectSeverityTag(severity?: string) {
  if (!severity) return '-'
  return (
    <Tag size="sm" bordered colors={DEFECT_SEVERITY_TAG_COLORS[severity] ?? 'neutral'}>
      {labelOf(DEFECT_SEVERITY_OPTIONS, severity)}
    </Tag>
  )
}

export function renderVersionStatusTag(status?: string, record?: { code?: string; name?: string }) {
  if (!status) return '-'
  const text = `${record?.code ?? ''}${record?.name ?? ''}`
  const isTesting = status === 'draft' && /rc|beta|test|候选|测试/i.test(text)
  if (isTesting) {
    return (
      <Tag size="sm" bordered colors="secondary">
        测试中
      </Tag>
    )
  }
  if (status === 'draft') {
    return (
      <Tag size="sm" bordered colors="warning">
        开发中
      </Tag>
    )
  }
  return renderEnumTag(VERSION_STATUS_OPTIONS, status, 'primary')
}
