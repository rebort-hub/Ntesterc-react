/** JSONPath 表达式库（项目级本地草稿） */

export interface ApiJsonPathSavedExpr {
  id: string
  name: string
  path: string
  description: string
  sampleJson?: string
  createdAt: string
}

export interface ApiJsonPathDraft {
  expressions: ApiJsonPathSavedExpr[]
  lastPayload?: string
  lastPath?: string
}

const LS_PREFIX = 'apitest-jsonpath-draft:'

function empty(): ApiJsonPathDraft {
  return { expressions: [] }
}

export function loadJsonPathDraft(projectId: number): ApiJsonPathDraft {
  try {
    const raw = localStorage.getItem(`${LS_PREFIX}${projectId}`)
    if (!raw) return empty()
    const j = JSON.parse(raw) as ApiJsonPathDraft
    return {
      expressions: Array.isArray(j.expressions) ? j.expressions : [],
      lastPayload: j.lastPayload,
      lastPath: j.lastPath,
    }
  } catch {
    return empty()
  }
}

export function saveJsonPathDraft(projectId: number, draft: ApiJsonPathDraft) {
  try {
    localStorage.setItem(`${LS_PREFIX}${projectId}`, JSON.stringify(draft))
  } catch {
    /* quota */
  }
}

export function newJsonPathExprId(): string {
  return `jpe_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}
