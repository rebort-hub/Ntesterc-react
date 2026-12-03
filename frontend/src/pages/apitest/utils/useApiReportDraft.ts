export type ReportTrigger = 'manual' | 'schedule' | 'ci'

export interface ApiReportDraft {
  title: string
  description: string
  trigger: ReportTrigger
  executor: string
}

export const REPORT_TRIGGER_OPTIONS: { value: ReportTrigger; label: string }[] = [
  { value: 'manual', label: '手动执行' },
  { value: 'schedule', label: '定时任务' },
  { value: 'ci', label: 'CI 流水线' },
]

export function defaultReportDraft(
  collectionName?: string,
  executorName = '当前用户',
): ApiReportDraft {
  return {
    title: collectionName || '',
    description: collectionName ? `${collectionName} 自动化执行报告` : '',
    trigger: 'manual',
    executor: executorName,
  }
}

function draftKey(projectId: number, runLogId: number) {
  return `api-auto-report-draft:v1:${projectId}:${runLogId}`
}

export function loadReportDraft(
  projectId: number,
  runLogId: number,
  collectionName?: string,
  executorName = '当前用户',
): ApiReportDraft {
  try {
    const raw = localStorage.getItem(draftKey(projectId, runLogId))
    if (!raw) return defaultReportDraft(collectionName, executorName)
    const merged = { ...defaultReportDraft(collectionName, executorName), ...JSON.parse(raw) }
    if (merged.executor === '当前用户' && executorName !== '当前用户') {
      merged.executor = executorName
    }
    return merged
  } catch {
    return defaultReportDraft(collectionName, executorName)
  }
}

export function saveReportDraft(projectId: number, runLogId: number, draft: ApiReportDraft) {
  try {
    localStorage.setItem(draftKey(projectId, runLogId), JSON.stringify(draft))
  } catch {
    /* ignore */
  }
}

export function formatReportCode(runLogId: number, createdAt?: string | null): string {
  if (!createdAt) return `RPT-${runLogId}`
  const d = createdAt.replace(/[-:TZ.]/g, '').slice(0, 14)
  return `RPT-${d || runLogId}`
}

export function triggerLabel(trigger: ReportTrigger): string {
  return REPORT_TRIGGER_OPTIONS.find((o) => o.value === trigger)?.label || trigger
}
