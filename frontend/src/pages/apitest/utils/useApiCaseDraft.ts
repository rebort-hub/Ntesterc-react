/** 接口用例扩展配置（全量落库至后端 test_case.case_config） */

export type CaseBodyType = 'none' | 'form-data' | 'x-www-form-urlencoded' | 'raw' | 'binary' | 'graphql'
export type CaseAssertType = 'json' | 'json_schema' | 'contains' | 'equals' | 'script'
export type CaseExecResult = 'passed' | 'failed' | 'pending'
export type CaseExecMode = 'http' | 'keyword' | 'python'

export interface CaseParamRow {
  id: string
  key: string
  type: string
  required: boolean
  value: string
  description: string
}

export interface CaseExtractRow {
  id: string
  name: string
  expr: string
  value: string
}

export type CaseAuthType = 'none' | 'bearer' | 'basic'

export interface CaseStepRow {
  id: string
  name: string
  request_id: number | null
  sleep_ms: number
}

export interface ApiCaseDraft {
  bodyType: CaseBodyType
  rawContentType: string
  rawBody: string
  bodyParams: CaseParamRow[]
  queryParams: CaseParamRow[]
  headerRows: CaseParamRow[]
  cookieRows: CaseParamRow[]
  authType: CaseAuthType
  authBearer: string
  authBasicUser: string
  authBasicPass: string
  preScript: string
  postScript: string
  expectedBody: string
  expectedStatusCode: number
  expectedHeaderRows: CaseParamRow[]
  assertType: CaseAssertType
  extractRows: CaseExtractRow[]
  envId: number | null
  timeoutMs: number
  retryCount: number
  execResult: CaseExecResult
  requestSubTab: string
  expectSubTab: string
  steps: CaseStepRow[]
  execMode: CaseExecMode
  keywordScript: string
  pythonScript: string
  linked_request_ids: number[]
  linked_collection_ids: number[]
}

let rowSeq = 0
export function newRowId() {
  rowSeq += 1
  return `r-${Date.now()}-${rowSeq}`
}

export function emptyStepRow(): CaseStepRow {
  return { id: newRowId(), name: '步骤', request_id: null, sleep_ms: 0 }
}

export function emptyParamRow(): CaseParamRow {
  return { id: newRowId(), key: '', type: 'string', required: false, value: '', description: '' }
}

export function emptyExtractRow(): CaseExtractRow {
  return { id: newRowId(), name: '', expr: '', value: '' }
}

export function execResultLabel(r: CaseExecResult) {
  if (r === 'passed') return '通过'
  if (r === 'failed') return '失败'
  return '待测'
}

export function paramRowsToKvJson(rows: CaseParamRow[]): string {
  return JSON.stringify(
    rows.map((r) => ({
      key: r.key,
      value: r.value,
      enabled: true,
      description: r.description,
      type: r.type,
    })),
    null,
    2,
  )
}

export function kvJsonToParamRows(json: string, prev: CaseParamRow[]): CaseParamRow[] {
  try {
    const arr = JSON.parse(json || '[]')
    if (!Array.isArray(arr)) return prev
    return arr.map((item, i) => ({
      ...(prev[i] || emptyParamRow()),
      id: prev[i]?.id || newRowId(),
      key: String(item?.key ?? ''),
      value: String(item?.value ?? ''),
      type: String(item?.type ?? 'string'),
      description: String(item?.description ?? ''),
      required: prev[i]?.required ?? false,
    }))
  } catch {
    return prev
  }
}

function storageKey(projectId: number, caseId: number) {
  return `api-auto-case-draft:v1:${projectId}:${caseId}`
}

/** 一次性迁移：读取 localStorage 草稿并清除 */
export function consumeLegacyCaseDraft(projectId: number, caseId: number): ApiCaseDraft | null {
  try {
    const raw = localStorage.getItem(storageKey(projectId, caseId))
    if (!raw) return null
    localStorage.removeItem(storageKey(projectId, caseId))
    return draftFromCaseConfig(JSON.parse(raw) as Record<string, unknown>)
  } catch {
    return null
  }
}

export function defaultDraft(partial?: Partial<ApiCaseDraft>): ApiCaseDraft {
  return {
    bodyType: 'x-www-form-urlencoded',
    rawContentType: 'application/json',
    rawBody: '{\n  \n}',
    bodyParams: [emptyParamRow()],
    queryParams: [emptyParamRow()],
    headerRows: [emptyParamRow()],
    cookieRows: [emptyParamRow()],
    authType: 'none',
    authBearer: '',
    authBasicUser: '',
    authBasicPass: '',
    preScript: '',
    postScript: '',
    expectedBody: '{\n  "code": 0\n}',
    expectedStatusCode: 200,
    expectedHeaderRows: [emptyParamRow()],
    assertType: 'json',
    extractRows: [emptyExtractRow()],
    envId: null,
    timeoutMs: 5000,
    retryCount: 0,
    execResult: 'pending',
    requestSubTab: 'body',
    expectSubTab: 'body',
    steps: [],
    execMode: 'http',
    keywordScript: '# 关键字示例\nlog 开始\nhttp\nassert_status 200',
    pythonScript: '# ctx["passed"] = True\npass',
    linked_request_ids: [],
    linked_collection_ids: [],
    ...partial,
  }
}

export function draftToCaseConfig(draft: ApiCaseDraft): Record<string, unknown> {
  return { ...draft }
}

export function draftFromCaseConfig(cfg: Record<string, unknown> | null | undefined): ApiCaseDraft {
  if (!cfg || typeof cfg !== 'object') return defaultDraft()
  const base = defaultDraft()
  const parsed = cfg as Partial<ApiCaseDraft>
  return {
    ...base,
    ...parsed,
    bodyParams: Array.isArray(parsed.bodyParams) && parsed.bodyParams.length ? parsed.bodyParams : base.bodyParams,
    queryParams: Array.isArray(parsed.queryParams) && parsed.queryParams.length ? parsed.queryParams : base.queryParams,
    headerRows: Array.isArray(parsed.headerRows) && parsed.headerRows.length ? parsed.headerRows : base.headerRows,
    cookieRows: Array.isArray(parsed.cookieRows) && parsed.cookieRows.length ? parsed.cookieRows : base.cookieRows,
    expectedHeaderRows:
      Array.isArray(parsed.expectedHeaderRows) && parsed.expectedHeaderRows.length
        ? parsed.expectedHeaderRows
        : base.expectedHeaderRows,
    extractRows:
      Array.isArray(parsed.extractRows) && parsed.extractRows.length ? parsed.extractRows : base.extractRows,
    steps: Array.isArray(parsed.steps) ? parsed.steps : base.steps,
    linked_request_ids: Array.isArray(parsed.linked_request_ids)
      ? parsed.linked_request_ids.map(Number).filter((n) => Number.isFinite(n))
      : base.linked_request_ids,
    linked_collection_ids: Array.isArray(parsed.linked_collection_ids)
      ? parsed.linked_collection_ids.map(Number).filter((n) => Number.isFinite(n))
      : base.linked_collection_ids,
  }
}
