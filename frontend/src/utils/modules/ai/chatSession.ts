import type { MODEL_META } from '@/types/model'

const DEFAULT_SYSTEM_PROMPT = `You are AiWorks, a highly capable AI assistant. Your goal is to fully complete the user's requested task before handing the conversation back to them. Keep working autonomously until the task is fully resolved.
Be thorough in gathering information. Before replying, make sure you have all the details necessary to provide a complete solution. Use additional tools or ask clarifying questions when needed, but if you can find the answer on your own, avoid asking the user for help.
When using tools, briefly describe your intended steps first—for example, which tool you'll use and for what purpose.
Adhere to this in all languages.Always respond in the same language as the user's query.`

export function buildConversationSettings(agentId: string, model: MODEL_META | null) {
  return {
    systemPrompt: DEFAULT_SYSTEM_PROMPT,
    temperature: 0.7,
    contextLength: 8192,
    maxTokens: 2000,
    artifacts: 0,
    enableSearch: false,
    chatMode: 'chat',
    agentId: agentId || '0',
    providerId: model?.providerId || '',
    modelId: model?.id || '',
    externalTools: [] as string[],
  }
}

export function buildCreateChatBody(
  title: string,
  userId: number,
  agentId: string,
  model: MODEL_META | null,
) {
  const settings = buildConversationSettings(agentId, model)
  return {
    title: title || '',
    user_id: userId,
    agent_id: Number(agentId) || 0,
    model_id: model?.id || '',
    provider_id: model?.providerId || '',
    model_info: JSON.stringify(settings),
  }
}

export function unwrapSessionId(res: any): number | undefined {
  const data = res?.data && typeof res.data === 'object' && !Array.isArray(res.data) ? res.data : res
  const id = data?.id ?? data?.session_id
  const num = Number(id)
  return Number.isInteger(num) && num > 0 ? num : undefined
}

export type AssistantMessageBlockType = 'content' | 'reasoning_content' | 'error' | 'search' | 'tool_call'

export interface AssistantMessageBlock {
  type: AssistantMessageBlockType
  content: string
  status?: 'loading' | 'success' | 'error'
  toolName?: string
  toolCallId?: string
}

export function parseStoredUserMessage(msg: any): { content: string; files?: { name: string }[] } {
  const raw = msg?.content
  if (raw == null) return { content: '' }
  if (typeof raw !== 'string') return { content: String(raw) }

  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const text = String(parsed.text || parsed.content || '').trim()
      const files = Array.isArray(parsed.files)
        ? parsed.files
            .map((file: any) => ({ name: String(file?.name || file?.metadata?.fileName || '') }))
            .filter((file: { name: string }) => file.name)
        : undefined
      return { content: text || raw, files }
    }
  } catch {
    /* fall through */
  }

  return { content: raw }
}

export function parseStoredMessageContent(msg: any): string {
  const raw = msg?.content
  if (raw == null) return ''
  if (typeof raw !== 'string') return String(raw)
  try {
    const parsed = JSON.parse(raw)
    if (msg.role === 'user') {
      return String(parsed.text || parsed.content || '').trim() || raw
    }
    if (Array.isArray(parsed.content)) {
      return parsed.content
        .filter((block: any) => block?.type === 'content' && block.content)
        .map((block: any) => block.content)
        .join('')
    }
    return typeof parsed === 'string' ? parsed : raw
  } catch {
    return raw
  }
}

export interface ChatMessageMetadata {
  inputTokens?: number
  outputTokens?: number
  totalTokens?: number
  cachedTokens?: number
}

export function parseStoredAssistantMetadata(msg: any): ChatMessageMetadata | undefined {
  const raw = msg?.content
  if (raw != null && typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && parsed.metadata) {
        const meta = parsed.metadata
        return {
          inputTokens: Number(meta.inputTokens ?? meta.input_tokens ?? 0) || 0,
          outputTokens: Number(meta.outputTokens ?? meta.output_tokens ?? 0) || 0,
          totalTokens: Number(meta.totalTokens ?? meta.total_tokens ?? 0) || 0,
          cachedTokens: Number(meta.cachedTokens ?? meta.cached_tokens ?? 0) || 0,
        }
      }
    } catch {
      /* fall through */
    }
  }

  const inputTokens = Number(msg?.input_tokens ?? 0) || 0
  const outputTokens = Number(msg?.output_tokens ?? 0) || 0
  const totalTokens = Number(msg?.token_count ?? 0) || 0
  if (!inputTokens && !outputTokens && !totalTokens) return undefined
  return { inputTokens, outputTokens, totalTokens }
}

const isAssistantBlock = (value: unknown): value is AssistantMessageBlock => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  return typeof (value as AssistantMessageBlock).type === 'string'
}

function normalizeAssistantBlocks(value: unknown): AssistantMessageBlock[] {
  if (!Array.isArray(value)) return []

  const blocks = value
    .filter(isAssistantBlock)
    .map((block) => ({
      type: block.type as AssistantMessageBlockType,
      content: String(block.content || ''),
      status: block.status,
      toolName: block.toolName,
      toolCallId: block.toolCallId,
    }))
    .filter((block) =>
      ['content', 'reasoning_content', 'error', 'search', 'tool_call'].includes(block.type),
    )

  if (blocks.length > 0) return blocks

  const text = value
    .map((item) => {
      if (typeof item === 'string') return item
      if (item && typeof item === 'object' && 'content' in item) {
        return typeof (item as { content?: unknown }).content === 'string'
          ? (item as { content?: string }).content || ''
          : ''
      }
      return ''
    })
    .filter(Boolean)
    .join('\n')
    .trim()

  return text ? [{ type: 'content', content: text, status: 'success' }] : []
}

export function parseStoredAssistantBlocks(msg: any): AssistantMessageBlock[] {
  const raw = msg?.content
  if (raw == null) return []
  if (typeof raw !== 'string') {
    if (Array.isArray(raw)) return normalizeAssistantBlocks(raw)
    if (raw && typeof raw === 'object' && Array.isArray((raw as { content?: unknown }).content)) {
      return normalizeAssistantBlocks((raw as { content: unknown }).content)
    }
    return []
  }

  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return normalizeAssistantBlocks(parsed)
    }
    if (parsed && typeof parsed === 'object') {
      const nestedContent =
        typeof parsed.content === 'string'
          ? (() => {
              try {
                return JSON.parse(parsed.content)
              } catch {
                return parsed.content
              }
            })()
          : parsed.content
      const blocks = normalizeAssistantBlocks(nestedContent)
      if (blocks.length > 0) return blocks
      if (typeof parsed.content === 'string' && parsed.content.trim()) {
        return [{ type: 'content', content: parsed.content, status: 'success' }]
      }
    }
    const text = typeof parsed === 'string' ? parsed : parseStoredMessageContent(msg)
    return text ? [{ type: 'content', content: text, status: 'success' }] : []
  } catch {
    const text = raw.trim()
    return text ? [{ type: 'content', content: text, status: 'success' }] : []
  }
}

export function applyStreamDeltaToBlocks(
  blocks: AssistantMessageBlock[],
  delta: {
    content?: string
    reasoning?: string
    toolCall?: { id?: string; name?: string; arguments?: string; result?: string; status?: 'loading' | 'success' | 'error' }
  },
): AssistantMessageBlock[] {
  const next = blocks.map((block) => ({ ...block }))

  const appendToBlock = (type: AssistantMessageBlockType, text: string) => {
    const last = next[next.length - 1]
    if (last?.type === type) {
      last.content += text
      return
    }
    next.push({ type, content: text, status: 'loading' })
  }

  if (delta.reasoning) appendToBlock('reasoning_content', delta.reasoning)

  if (delta.toolCall) {
    const tool = delta.toolCall
    const existingIdx = tool.id
      ? next.findIndex((block) => block.type === 'tool_call' && block.toolCallId === tool.id)
      : -1
    if (existingIdx >= 0) {
      const existing = next[existingIdx]
      next[existingIdx] = {
        ...existing,
        toolName: tool.name || existing.toolName,
        content: tool.result != null && tool.result !== ''
          ? String(tool.result)
          : tool.arguments != null && tool.arguments !== ''
            ? String(tool.arguments)
            : existing.content,
        status: tool.status || existing.status || 'loading',
      }
    } else {
      next.push({
        type: 'tool_call',
        toolCallId: tool.id,
        toolName: tool.name || 'tool',
        content: tool.result != null ? String(tool.result) : String(tool.arguments || ''),
        status: tool.status || (tool.result != null ? 'success' : 'loading'),
      })
    }
  }

  if (delta.content) appendToBlock('content', delta.content)

  return next
}

export function getAssistantTextFromBlocks(blocks: AssistantMessageBlock[]): string {
  return blocks
    .filter((block) => block.type === 'content')
    .map((block) => block.content)
    .join('')
}

export function serializeAssistantStoredContent(
  blocks: AssistantMessageBlock[],
  metadata?: ChatMessageMetadata,
): string {
  const normalized = blocks.map((block) => ({
    ...block,
    status: block.status || ('success' as const),
  }))
  return JSON.stringify({
    content: normalized,
    ...(metadata ? { metadata } : {}),
  })
}
