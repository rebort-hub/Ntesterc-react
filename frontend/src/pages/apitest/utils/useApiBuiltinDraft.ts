/** 内置函数页：项目级自定义函数（本地草稿，待后端） */

export interface ApiBuiltinCustomRow {
  id: string
  name: string
  format: string
  description: string
  createdAt: string
}

export interface ApiBuiltinDraft {
  customFunctions: ApiBuiltinCustomRow[]
}

const LS_PREFIX = 'apitest-builtin-draft:'

function emptyDraft(): ApiBuiltinDraft {
  return { customFunctions: [] }
}

export function loadBuiltinDraft(projectId: number): ApiBuiltinDraft {
  try {
    const raw = localStorage.getItem(`${LS_PREFIX}${projectId}`)
    if (!raw) return emptyDraft()
    const j = JSON.parse(raw) as ApiBuiltinDraft
    return {
      customFunctions: Array.isArray(j.customFunctions) ? j.customFunctions : [],
    }
  } catch {
    return emptyDraft()
  }
}

export function saveBuiltinDraft(projectId: number, draft: ApiBuiltinDraft) {
  try {
    localStorage.setItem(`${LS_PREFIX}${projectId}`, JSON.stringify(draft))
  } catch {
    /* quota */
  }
}

export function newCustomBuiltinId(): string {
  return `custom_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}
