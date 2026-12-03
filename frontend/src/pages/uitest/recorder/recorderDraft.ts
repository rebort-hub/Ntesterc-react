export const RECORDER_DRAFT_STORAGE_KEY = 'ui-recorder-orchestrator-draft'

export interface RecorderOrchestratorDraft {
  projectId: number
  sessionKey: string
  label: string
  baseUrl?: string
  flow_data: string
  steps_json: string
  savedAt: string
}

export function saveRecorderOrchestratorDraft(draft: Omit<RecorderOrchestratorDraft, 'savedAt'>) {
  const payload: RecorderOrchestratorDraft = { ...draft, savedAt: new Date().toISOString() }
  sessionStorage.setItem(RECORDER_DRAFT_STORAGE_KEY, JSON.stringify(payload))
}

export function loadRecorderOrchestratorDraft(): RecorderOrchestratorDraft | null {
  try {
    const raw = sessionStorage.getItem(RECORDER_DRAFT_STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as RecorderOrchestratorDraft
    if (!data?.flow_data || !data.projectId) return null
    return data
  } catch {
    return null
  }
}

export function clearRecorderOrchestratorDraft() {
  sessionStorage.removeItem(RECORDER_DRAFT_STORAGE_KEY)
}
