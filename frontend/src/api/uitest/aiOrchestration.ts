import { request } from '@/api/request'
import { UI_AUTOMATION_BASE } from './constants'

export interface UiQuickPromptItem {
  id: string
  label: string
  prompt: string
  scope?: 'required' | 'optional' | 'none'
}

export interface UiMcpServerSummary {
  id?: number
  name?: string
  type?: string
  category?: string
  abstract?: string
  status?: string
}

export interface UiMcpStatus {
  external_tools: string[]
  configured_servers: UiMcpServerSummary[]
  missing_servers: string[]
  browser_automation_available: UiMcpServerSummary[]
  setup_hint?: string
}

export interface UiPromptTemplateItem {
  id: string
  title: string
  body: string
  variables: string[]
  category?: string
  is_builtin?: boolean
  rule_id?: number
}

export interface UiPromptTemplateCatalog {
  source?: 'database' | 'registry'
  variable_schema: Record<string, string>
  templates: UiPromptTemplateItem[]
}

export interface UiPromptRuleItem {
  id: number
  rule_type: string
  rule_key: string
  title: string
  content: string
  variables_json?: string[] | null
  category?: string | null
  sort_order?: number
  is_builtin?: boolean
  status?: string
  description?: string | null
}

export interface UiWorkspaceDraftItem {
  id: number
  project_id: number
  draft_type: string
  source: string
  title: string
  batch_key: string
  draft_status: string
  session_id?: number | null
  preview?: string
  created_time?: string
}

export interface UiAiOrchestrationBootstrap {
  supervisor_agent_name: string
  supervisor_agent_id: number | null
  supervisor_prompt: string
  supervisor_tools: string[]
  external_tools: string[]
  mcp_status: UiMcpStatus | null
  prompt_templates: UiPromptTemplateCatalog | null
  welcome: string
  quick_prompts: UiQuickPromptItem[]
  subagents: Array<{ type: string; description: string; tools: string[]; external_tools?: string[] }>
  project_context: Record<string, unknown> | null
}

/** 获取 UI AI 编排启动配置 */
export function fetchUiAiOrchestrationBootstrap(projectId?: number) {
  return request<UiAiOrchestrationBootstrap>({
    method: 'get',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/bootstrap`,
    params: projectId ? { project_id: projectId } : undefined,
  })
}

/** 获取 UI 项目 AI 上下文 */
export function fetchUiAiOrchestrationProjectContext(projectId: number) {
  return request({
    method: 'get',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/project-context/${projectId}`,
  })
}

/** 获取平台 MCP 服务绑定状态 */
export function fetchUiAiMcpServers() {
  return request<UiMcpStatus>({
    method: 'get',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/mcp-servers`,
  })
}

/** 获取约束提示词模板目录 */
export function fetchUiAiPromptTemplates() {
  return request<UiPromptTemplateCatalog>({
    method: 'get',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/prompt-templates`,
  })
}

/** 渲染约束提示词模板 */
export function renderUiAiPromptTemplate(payload: { template_id: string; variables?: Record<string, unknown> }) {
  return request<{ template_id: string; rendered: string }>({
    method: 'post',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/render-template`,
    data: payload,
  })
}

/** 提示词规则列表 */
export function fetchUiAiPromptRules(params?: { rule_type?: string; keyword?: string }) {
  return request<{ items: UiPromptRuleItem[]; total: number }>({
    method: 'get',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/prompt-rules`,
    params,
  })
}

/** 更新提示词规则 */
export function updateUiAiPromptRule(ruleId: number, data: Partial<UiPromptRuleItem>) {
  return request<UiPromptRuleItem>({
    method: 'put',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/prompt-rules/${ruleId}`,
    data,
  })
}

/** 创建提示词规则 */
export function createUiAiPromptRule(data: {
  rule_type: string
  rule_key: string
  title?: string
  content?: string
  variables_json?: string[] | null
  category?: string | null
  sort_order?: number
  status?: string
  description?: string | null
}) {
  return request<UiPromptRuleItem>({
    method: 'post',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/prompt-rules`,
    data,
  })
}

/** 导入 AI 探索元素 */
export function importUiAiElements(payload: {
  project_id: number
  page_name?: string
  elements: Array<Record<string, unknown>>
  skip_duplicates?: boolean
}) {
  return request({
    method: 'post',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/import-elements`,
    data: payload,
  })
}

/** 获取工作区草稿列表 */
export function fetchUiAiWorkspaceDrafts(projectId: number, draftType?: string) {
  return request<{ items: UiWorkspaceDraftItem[]; total: number }>({
    method: 'get',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/workspace-drafts`,
    params: { project_id: projectId, draft_type: draftType, draft_status: 'pending' },
  })
}

/** 忽略草稿 */
export function dismissUiAiWorkspaceDraft(draftId: number) {
  return request({
    method: 'post',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/workspace-drafts/${draftId}/dismiss`,
  })
}

/** 采纳草稿为用例 */
export function adoptUiAiWorkspaceDraft(payload: {
  draft_id: number
  name?: string
  mark_active?: boolean
  suite_id?: number
}) {
  return request({
    method: 'post',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/adopt-draft`,
    data: payload,
  })
}

/** 失败任务列表 */
export function fetchUiAiFailedJobs(projectId: number, keyword?: string) {
  return request<{ items: Array<Record<string, unknown>>; total: number }>({
    method: 'get',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/failed-jobs`,
    params: { project_id: projectId, keyword },
  })
}

/** 失败任务详情 */
export function fetchUiAiFailedJobDetail(jobId: number) {
  return request({
    method: 'get',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/failed-jobs/${jobId}/detail`,
  })
}

export interface UiPlaywrightArtifactFile {
  name: string
  relative_path: string
  size: number
  modified_time: string
  language?: string
}

export interface UiPlaywrightArtifactPreview {
  project_id: number
  relative_path: string
  absolute_path?: string
  name: string
  size: number
  modified_time: string
  content: string
  is_report?: boolean
}

/** Playwright / pytest 脚本列表 */
export function fetchUiPlaywrightArtifacts(projectId: number) {
  return request<{
    project_id: number
    test_dir: string
    scripts: UiPlaywrightArtifactFile[]
    reports: UiPlaywrightArtifactFile[]
  }>({
    method: 'get',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/playwright-artifacts`,
    params: { project_id: projectId },
  })
}

/** 预览 Playwright 脚本 */
export function fetchUiPlaywrightArtifactPreview(projectId: number, relativePath: string) {
  return request<UiPlaywrightArtifactPreview>({
    method: 'get',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/playwright-artifacts/preview`,
    params: { project_id: projectId, relative_path: relativePath },
  })
}

/** 执行 Playwright / pytest 脚本 */
export function runUiPlaywrightSpec(payload: {
  project_id: number
  relative_path: string
  job_name?: string
  headed?: boolean
}) {
  return request({
    method: 'post',
    url: `${UI_AUTOMATION_BASE}/ai-orchestration/playwright-artifacts/run`,
    data: payload,
  })
}

const UiAutoAiOrchestrationAPI = {
  bootstrap: fetchUiAiOrchestrationBootstrap,
  projectContext: fetchUiAiOrchestrationProjectContext,
  mcpServers: fetchUiAiMcpServers,
  promptTemplates: fetchUiAiPromptTemplates,
  renderTemplate: renderUiAiPromptTemplate,
  promptRules: fetchUiAiPromptRules,
  updatePromptRule: updateUiAiPromptRule,
  createPromptRule: createUiAiPromptRule,
  importElements: importUiAiElements,
  workspaceDrafts: fetchUiAiWorkspaceDrafts,
  dismissDraft: dismissUiAiWorkspaceDraft,
  adoptDraft: adoptUiAiWorkspaceDraft,
  failedJobs: fetchUiAiFailedJobs,
  failedJobDetail: fetchUiAiFailedJobDetail,
  playwrightArtifacts: fetchUiPlaywrightArtifacts,
  playwrightPreview: fetchUiPlaywrightArtifactPreview,
  runPlaywrightSpec: runUiPlaywrightSpec,
}

export default UiAutoAiOrchestrationAPI
