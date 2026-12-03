export const APP_RECORDER_DRAFT_STORAGE_KEY = 'app-recorder-orchestrator-draft'

export interface AppRecorderOrchestratorDraft {
  projectId: number
  sessionKey: string
  label: string
  package_name?: string
  flow_data: string
  steps_json: string
  savedAt: string
}

export function saveAppRecorderOrchestratorDraft(draft: Omit<AppRecorderOrchestratorDraft, 'savedAt'>) {
  const payload: AppRecorderOrchestratorDraft = { ...draft, savedAt: new Date().toISOString() }
  sessionStorage.setItem(APP_RECORDER_DRAFT_STORAGE_KEY, JSON.stringify(payload))
}

export function loadAppRecorderOrchestratorDraft(): AppRecorderOrchestratorDraft | null {
  try {
    const raw = sessionStorage.getItem(APP_RECORDER_DRAFT_STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as AppRecorderOrchestratorDraft
    if (!data?.flow_data || !data.projectId) return null
    return data
  } catch {
    return null
  }
}

export function clearAppRecorderOrchestratorDraft() {
  sessionStorage.removeItem(APP_RECORDER_DRAFT_STORAGE_KEY)
}
