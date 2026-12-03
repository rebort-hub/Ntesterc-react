import { useCallback, useEffect, useRef, useState } from 'react'
import {
  chatCompletionsApi,
  createSessionApi,
  saveChatCompletionsApi,
} from '@/api/ai/session'
import {
  fetchUiAiOrchestrationBootstrap,
  type UiAiOrchestrationBootstrap,
} from '@/api/uitest/aiOrchestration'
import type { ChatMessageItemData } from '@/components/ai/ChatMessageItem'
import { useModelProviderStore } from '@/store/useModelProviderStore'
import { useUserStore } from '@/store/useUserStore'
import {
  applyStreamDeltaToBlocks,
  buildCreateChatBody,
  getAssistantTextFromBlocks,
  serializeAssistantStoredContent,
  unwrapSessionId,
  type AssistantMessageBlock,
} from '@/utils/modules/ai/chatSession'
import toast from '@/utils/core/toast'
import type { MODEL_META } from '@/types/model'

const WELCOME_MESSAGE_ID = 'ui-orchestration-welcome'

interface UseUiOrchestrationChatOptions {
  projectId: number
  refreshToken?: number
  onWorkspaceUpdated?: () => void
}

export function useUiOrchestrationChat({
  projectId,
  refreshToken = 0,
  onWorkspaceUpdated,
}: UseUiOrchestrationChatOptions) {
  const [bootstrap, setBootstrap] = useState<UiAiOrchestrationBootstrap | null>(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [messages, setMessages] = useState<ChatMessageItemData[]>([])
  const [conversationId, setConversationId] = useState<number | null>(null)
  const [selectedModel, setSelectedModel] = useState<MODEL_META | null>(null)
  const [hideToolCalls, setHideToolCalls] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const assistantBlocksRef = useRef<AssistantMessageBlock[]>([])
  const bootstrapLoadedRef = useRef<number | null>(null)

  const initModels = useModelProviderStore((s) => s.initModels)
  const userInfo = useUserStore((s) => s.userInfo)
  const userId = Number(userInfo?.id || 0)

  const agentId = String(bootstrap?.supervisor_agent_id || '')

  const loadBootstrap = useCallback(async (force = false) => {
    if (!force && bootstrapLoadedRef.current === projectId) return
    bootstrapLoadedRef.current = projectId
    setLoading(true)
    try {
      const res = await fetchUiAiOrchestrationBootstrap(projectId)
      const data = ((res as any)?.data ?? res) as UiAiOrchestrationBootstrap
      setBootstrap(data)
      if (data?.welcome) {
        setMessages([{ id: WELCOME_MESSAGE_ID, role: 'assistant', content: data.welcome }])
      }
      if (!data?.supervisor_agent_id) {
        toast.warning('未找到「UI 测试编排」智能体，请刷新页面或联系管理员')
      }
    } catch (err: any) {
      bootstrapLoadedRef.current = null
      toast.error(err?.message || '加载 UI AI 编排配置失败')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  const resolveModel = useCallback(async (): Promise<MODEL_META> => {
    await initModels()
    const latestProviders = useModelProviderStore.getState().providers
    if (selectedModel?.providerId && selectedModel?.id) {
      const matched = latestProviders
        .filter((p) => p.isEnabled)
        .flatMap((p) =>
          p.config.models
            .filter((m) => m.enabled !== false)
            .map((m) => ({ ...m, group: p.name, providerId: p.id })),
        )
        .find((m) => m.providerId === selectedModel.providerId && m.id === selectedModel.id)
      if (matched) return matched
    }
    const provider = latestProviders.find((p) => p.isEnabled)
    const model = provider?.config.models.find((m) => m.enabled !== false)
    if (!provider || !model) throw new Error('请先在 AI 资源配置中启用模型')
    const resolved = { ...model, group: provider.name, providerId: provider.id }
    setSelectedModel(resolved)
    return resolved
  }, [initModels, selectedModel])

  const ensureSession = useCallback(
    async (model: MODEL_META): Promise<number> => {
      if (conversationId && conversationId > 0) return conversationId
      if (!agentId || !userId) throw new Error('缺少智能体或用户信息')
      const res = await createSessionApi(
        buildCreateChatBody(`UI测试-${projectId}`, userId, agentId, model),
      )
      const sessionId = unwrapSessionId(res)
      if (!sessionId) throw new Error('创建会话失败')
      setConversationId(sessionId)
      return sessionId
    },
    [agentId, conversationId, projectId, userId],
  )

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const sendMessage = useCallback(
    async (text: string, files: File[] = []) => {
      const trimmed = text.trim()
      if ((!trimmed && !files.length) || sending) return

      try {
        const model = await resolveModel()
        const sessionId = await ensureSession(model)

        const assistantId = `${Date.now()}-assistant`
        assistantBlocksRef.current = []

        setMessages((prev) => [
          ...prev.filter((m) => m.id !== WELCOME_MESSAGE_ID),
          {
            id: `${Date.now()}-user`,
            role: 'user',
            content: trimmed,
            files: files.map((file) => ({ name: file.name })),
          },
          { id: assistantId, role: 'assistant', content: '', blocks: [], isStreaming: true },
        ])
        setSending(true)

        let buffer = ''
        const streamUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0, cachedTokens: 0 }
        abortRef.current = new AbortController()

        await chatCompletionsApi(
          {
            conversation_id: sessionId,
            provider: model.providerId,
            model: model.id,
            userMessage: {
              text: trimmed,
              ui_project_id: projectId,
              search: false,
              think: false,
              files: [],
              links: [],
            },
            temperature: 0.7,
            context_length: 8192,
          },
          (chunk: string) => {
            buffer += chunk
            const lines = buffer.split('\n')
            buffer = lines.pop() || ''
            for (const rawLine of lines) {
              const line = rawLine.replace(/\r$/, '').trim()
              if (!line.startsWith('data:')) continue
              const str = line.slice(5).trimStart()
              if (!str || str === '[DONE]') continue
              try {
                const json = JSON.parse(str)
                const delta = json.choices?.[0]?.delta
                const reasoning =
                  delta?.reasoning_content || delta?.reasoning || json.reasoning_content || ''
                const content = delta?.content || json.text || ''
                const toolCallRaw = Array.isArray(delta?.tool_calls) ? delta.tool_calls[0] : undefined
                const toolCall = toolCallRaw
                  ? {
                      id: String(toolCallRaw.id || ''),
                      name: String(toolCallRaw.function?.name || ''),
                      arguments:
                        toolCallRaw.function?.arguments != null
                          ? String(toolCallRaw.function.arguments)
                          : undefined,
                      result:
                        toolCallRaw.function?.result != null
                          ? String(toolCallRaw.function.result)
                          : undefined,
                      status: (toolCallRaw.function?.result != null ? 'success' : 'loading') as
                        | 'loading'
                        | 'success',
                    }
                  : undefined
                const usage = json.usage
                if (usage && typeof usage === 'object') {
                  streamUsage.inputTokens += Number(usage.prompt_tokens ?? 0) || 0
                  streamUsage.outputTokens += Number(usage.completion_tokens ?? 0) || 0
                  streamUsage.totalTokens += Number(usage.total_tokens ?? 0) || 0
                }
                if (!reasoning && !content && !toolCall) continue

                setMessages((prev) =>
                  prev.map((msg) => {
                    if (msg.id !== assistantId) return msg
                    const blocks =
                      reasoning || content || toolCall
                        ? applyStreamDeltaToBlocks(msg.blocks || [], {
                            reasoning: reasoning || undefined,
                            content: content || undefined,
                            toolCall,
                          })
                        : msg.blocks || []
                    assistantBlocksRef.current = blocks
                    return {
                      ...msg,
                      blocks,
                      content: getAssistantTextFromBlocks(blocks) || msg.content,
                    }
                  }),
                )
              } catch {
                /* ignore malformed chunk */
              }
            }
          },
          abortRef.current.signal,
          files,
        )

        setMessages((prev) =>
          prev.map((msg) => (msg.id === assistantId ? { ...msg, isStreaming: false } : msg)),
        )

        await saveChatCompletionsApi({
          conversation_id: sessionId,
          role: 'assistant',
          content: serializeAssistantStoredContent(assistantBlocksRef.current),
          token_count: streamUsage.totalTokens,
          input_tokens: streamUsage.inputTokens,
          output_tokens: streamUsage.outputTokens,
          cached_tokens: streamUsage.cachedTokens,
        })
        onWorkspaceUpdated?.()
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          setMessages((prev) =>
            prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)),
          )
        } else {
          toast.error(err?.message || '发送失败')
          setMessages((prev) => prev.filter((m) => !m.isStreaming))
        }
      } finally {
        setSending(false)
        abortRef.current = null
      }
    },
    [ensureSession, onWorkspaceUpdated, projectId, resolveModel, sending],
  )

  useEffect(() => {
    bootstrapLoadedRef.current = null
    setBootstrap(null)
    setConversationId(null)
    setMessages([])
    void loadBootstrap()
  }, [projectId, loadBootstrap])

  useEffect(() => {
    if (refreshToken <= 0) return
    void loadBootstrap(true)
  }, [refreshToken, loadBootstrap])

  return {
    bootstrap,
    loading,
    sending,
    messages,
    sendMessage,
    stopGeneration,
    hideToolCalls,
    setHideToolCalls,
    selectedModel,
    setSelectedModel,
    agentId,
  }
}
