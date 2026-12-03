import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'

export interface QuickPromptItem {
  id: string
  label: string
  prompt: string
  scope?: 'required' | 'optional' | 'none'
}

export interface AiOrchestrationBootstrap {
  supervisor_agent_name: string
  supervisor_agent_id: number | null
  supervisor_prompt: string
  supervisor_tools: string[]
  welcome: string
  quick_prompts: QuickPromptItem[]
  subagents: Array<{ type: string; description: string; tools: string[] }>
  project_context: Record<string, unknown> | null
}

/** 获取 AI 编排启动配置 */
export function fetchAiOrchestrationBootstrap(projectId?: number) {
  return request<AiOrchestrationBootstrap>({
    method: 'get',
    url: `${API_AUTOMATION_BASE}/ai-orchestration/bootstrap`,
    params: projectId ? { project_id: projectId } : undefined,
  })
}

/** 获取项目 AI 上下文 */
export function fetchAiOrchestrationProjectContext(projectId: number) {
  return request({
    method: 'get',
    url: `${API_AUTOMATION_BASE}/ai-orchestration/project-context/${projectId}`,
  })
}

const ApiAutoAiOrchestrationAPI = {
  bootstrap: fetchAiOrchestrationBootstrap,
  projectContext: fetchAiOrchestrationProjectContext,
}

export default ApiAutoAiOrchestrationAPI
