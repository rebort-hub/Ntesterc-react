import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Textarea from '@ntestercui/Textarea'
import { Popover } from '@ntestercui/Popover'
import ToolTip from '@ntestercui/Tooltip'
import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconFile,
  IconPaperclip,
  IconSearch,
  IconSend,
  IconSquare,
  IconBolt,
  IconMessageCircle,
  IconPlus,
  IconX,
} from '@tabler/icons-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import ChatMessageItem, { type ChatMessageItemData } from '@/components/ai/ChatMessageItem'
import {
  chatCompletionsApi,
  createSessionApi,
  deleteSessionApi,
  listSessionApi,
  saveChatCompletionsApi,
  updateSessionApi,
} from '@/api/ai/session'
import { listChatMsgApi } from '@/api/ai/chatMsg'
import { detailAiAgentApi } from '@/api/ai/agent'
import AgentCoverBadge from '@/components/ai/AgentCoverBadge'
import ModelSelector from '@/components/ai/ModelSelector'
import ChatHistorySidebar, { resolveSessionTitle } from '@/components/ai/ChatHistorySidebar'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import { useModelProviderStore } from '@/store/useModelProviderStore'
import { useUserStore } from '@/store/useUserStore'
import {
  applyStreamDeltaToBlocks,
  buildCreateChatBody,
  getAssistantTextFromBlocks,
  parseStoredAssistantBlocks,
  parseStoredAssistantMetadata,
  parseStoredMessageContent,
  parseStoredUserMessage,
  serializeAssistantStoredContent,
  unwrapSessionId,
} from '@/utils/modules/ai/chatSession'
import normalizePageResult, { fetchAllPages } from '@/utils/core/pagination'
import { collectPastedFiles, fileKey, isImageFile, mergeSelectedFiles } from '@/utils/modules/ai/chatFiles'
import {
  abortActiveStream,
  attachStreamAbortController,
  detachStreamAbortController,
  useChatPageStore,
} from '@/store/useChatPageStore'
import toast from '@/utils/core/toast'
import type { MODEL_META } from '@/types/model'
import '@/styles/modules/ai/page.css'

const EMPTY_MESSAGES: ChatMessageItemData[] = []

const WELCOME_MESSAGE_ID = 'welcome-welcome'
const CHAT_SIDEBAR_COLLAPSED_KEY = 'chat-sidebar-collapsed'

function normalizeSessionId(item: any) {
  return String(item?.id ?? item?.session_id ?? '')
}

export type ChatAssistantPageProps = {

  embedded?: boolean
}

function ChatAssistantPage({ embedded = false }: ChatAssistantPageProps) {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const agentId = embedded ? '0' : searchParams.get('agentId') || '0'
  const conversationId = embedded ? '' : searchParams.get('conversationId') || ''
  const isAgentMode = agentId !== '0'

  const [pageLoading, setPageLoading] = useState(true)
  const [loading, setLoading] = useState(false)
  const [sessions, setSessions] = useState<any[]>([])
  const [activeId, setActiveId] = useState(conversationId)
  const [input, setInput] = useState('')
  const [stopping, setStopping] = useState(false)
  const [enableWebSearch, setEnableWebSearch] = useState(false)
  const [enableDeepThink, setEnableDeepThink] = useState(false)
  const [selectedModel, setSelectedModel] = useState<MODEL_META | null>(null)
  const [historySearch, setHistorySearch] = useState('')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem(CHAT_SIDEBAR_COLLAPSED_KEY) === 'true',
  )
  const [modelPopoverOpen, setModelPopoverOpen] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [agentCover, setAgentCover] = useState('')
  const [assistantName, setAssistantName] = useState('AI 助手')
  const [welcomeText, setWelcomeText] = useState('')
  const abortControllerRef = useRef<AbortController | null>(null)
  const skipMessagesLoadRef = useRef(false)
  const previewUrlsRef = useRef<Map<string, string>>(new Map())
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const modelProviderStore = useModelProviderStore()
  const userInfo = useUserStore((s) => s.userInfo)
  const setChatMessages = useChatPageStore((s) => s.setChatMessages)
  const setSendingChatId = useChatPageStore((s) => s.setSendingChatId)
  const setActiveConversation = useChatPageStore((s) => s.setActiveConversation)
  const clearChatMessages = useChatPageStore((s) => s.clearChatMessages)
  const sendingChatId = useChatPageStore((s) => s.sendingChatId)
  const displayChatId = activeId || conversationId
  const messages = useChatPageStore((s) =>
    displayChatId ? s.messagesByChat[displayChatId] ?? EMPTY_MESSAGES : EMPTY_MESSAGES,
  )
  const sending = sendingChatId === displayChatId && !!displayChatId

  useEffect(() => {
    localStorage.setItem(CHAT_SIDEBAR_COLLAPSED_KEY, String(sidebarCollapsed))
  }, [sidebarCollapsed])

  const userName = useMemo(
    () => String(userInfo?.name || userInfo?.nickname || userInfo?.username || '用户'),
    [userInfo],
  )
  const userAvatar = useMemo(() => userInfo?.avatar as string | undefined, [userInfo])

  const getUserId = () => {
    const id = Number(userInfo?.id ?? userInfo?.user_id ?? 0)
    return Number.isInteger(id) && id > 0 ? id : 0
  }

  const createChatSession = async (title: string) => {
    const userId = getUserId()
    if (!userId) {
      throw new Error('用户信息未加载，请刷新页面后重试')
    }
    const res = await createSessionApi(buildCreateChatBody(title, userId, agentId, selectedModel))
    const id = unwrapSessionId(res)
    if (!id) {
      throw new Error('创建会话失败')
    }
    return id
  }

  const availableModels = useMemo<MODEL_META[]>(
    () =>
      modelProviderStore.providers
        .filter((provider) => provider.isEnabled)
        .flatMap((provider) =>
          provider.config.models
            .filter((model) => {
              if (model.enabled === false) return false
              const resolvedType = model.type || model.userConfig?.type
              return !resolvedType || resolvedType === 'chat'
            })
            .map((model) => ({ ...model, group: provider.name, providerId: provider.id })),
        ),
    [modelProviderStore.providers],
  )

  const sessionTitle = useMemo(() => {
    const current = sessions.find((s) => normalizeSessionId(s) === displayChatId)
    return resolveSessionTitle(displayChatId, String(current?.title || assistantName || '新对话'))
  }, [sessions, displayChatId, assistantName])

  const updateSessionTitle = async (sessionId: string, text: string) => {
    const preview = text.trim().slice(0, 50)
    if (!preview) return

    setSessions((prev) =>
      prev.map((item) => (normalizeSessionId(item) === sessionId ? { ...item, title: preview } : item)),
    )

    try {
      const userId = getUserId()
      if (!userId || !selectedModel) return
      await updateSessionApi(sessionId, buildCreateChatBody(preview, userId, agentId, selectedModel))
    } catch {
      /* 标题更新失败不影响聊天 */
    }
  }

  const rememberConversation = (sessionId: string, agId = agentId) => {
    const normalizedId = String(sessionId)
    if (!normalizedId) return
    setActiveConversation(agId, normalizedId)
  }

  const isStreamingSession = (sessionId: string) => {
    const state = useChatPageStore.getState()
    if (state.sendingChatId === sessionId) return true
    const cached = state.getChatMessages(sessionId)
    return cached.some((msg) => msg.role === 'assistant' && !!msg.isStreaming)
  }

  const shouldSkipApiOverwrite = (sessionId: string, apiCount: number) => {
    const state = useChatPageStore.getState()
    const cached = state.getChatMessages(sessionId)
    // 流式进行中禁止用接口结果覆盖本地消息（含 force）
    if (isStreamingSession(sessionId)) return true
    if (state.sendingChatId === sessionId && cached.length > 0) return true
    if (cached.length > apiCount) return true
    const lastCached = cached[cached.length - 1]
    if (lastCached?.role === 'assistant' && lastCached.isStreaming) return true
    return false
  }

  const getLatestSessionId = async (agId: string) => {
    const userId = getUserId()
    if (!userId) return ''
    try {
      const res = await listSessionApi({
        page_no: 1,
        page_size: 1,
        user_id: String(userId),
        ...(agId && agId !== '0' ? { agent_id: agId } : {}),
        order_by: JSON.stringify([{ updated_time: 'desc' }]),
      })
      const items = normalizePageResult(res, { page: 1, pageSize: 1 }).items
      return items.length ? normalizeSessionId(items[0]) : ''
    } catch {
      return ''
    }
  }

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    void modelProviderStore.initModels()
  }, [])

  useEffect(() => {
    if (!selectedModel && availableModels.length > 0) {
      setSelectedModel(availableModels[0])
      return
    }
    if (!selectedModel) return
    const matched = availableModels.some(
      (model) => model.providerId === selectedModel.providerId && model.id === selectedModel.id,
    )
    if (!matched) {
      setSelectedModel(availableModels[0] ?? null)
    }
  }, [availableModels, selectedModel])

  const replaceRoute = (convId: string, agId = agentId) => {
    if (embedded) return
    const params = new URLSearchParams()
    if (convId) params.set('conversationId', convId)
    if (agId && agId !== '0') params.set('agentId', agId)
    setSearchParams(params)
  }

  const loadAgentMeta = async (id: string): Promise<{ welcome: string }> => {
    const normalized = Number(id)
    if (!Number.isInteger(normalized) || normalized <= 0) {
      setAgentCover('')
      setAssistantName('AI 助手')
      setWelcomeText('')
      return { welcome: '' }
    }
    try {
      const res = await detailAiAgentApi(normalized)
      const agent = res && typeof res === 'object' ? (res as Record<string, unknown>) : null
      setAssistantName((agent?.name as string) || 'AI 助手')
      setAgentCover((agent?.cover as string) || '')
      let welcome = ''
      try {
        const cfg = agent?.config ? JSON.parse(String(agent.config)) : {}
        welcome = cfg.welcome?.trim() || ''
      } catch {
        welcome = ''
      }
      setWelcomeText(welcome)
      try {
        const model = agent?.model ? JSON.parse(String(agent.model)) : null
        if (model?.providerId && model?.id) {
          const matched = availableModels.find(
            (m) => m.providerId === model.providerId && m.id === model.id,
          )
          if (matched) setSelectedModel(matched)
        }
      } catch {
        /* ignore */
      }
      return { welcome }
    } catch {
      setAgentCover('')
      return { welcome: '' }
    }
  }

  const renderWelcomeMessage = (sessionId: string, text: string) => {
    const welcome = text.trim()
    if (!welcome) return
    const existing = useChatPageStore.getState().getChatMessages(sessionId)
    const realMessages = existing.filter((item) => item.id !== WELCOME_MESSAGE_ID)
    if (realMessages.length > 0) return
    setChatMessages(sessionId, [
      {
        id: WELCOME_MESSAGE_ID,
        role: 'assistant',
        content: welcome,
        blocks: [{ type: 'content', content: welcome, status: 'success' }],
      },
    ])
  }

  const loadSessions = async () => {
    setLoading(true)
    try {
      const userId = getUserId()
      const res = await listSessionApi({
        page_no: 1,
        page_size: 50,
        ...(userId ? { user_id: String(userId) } : {}),
        ...(agentId && agentId !== '0' ? { agent_id: agentId } : {}),
        order_by: JSON.stringify([{ updated_time: 'desc' }]),
      })
      setSessions(normalizePageResult(res, { page: 1, pageSize: 50 }).items)
    } finally {
      setLoading(false)
    }
  }

  const mapApiMessages = (msgs: any[]): ChatMessageItemData[] =>
    msgs.map((msg: any) => {
      if (msg.role === 'assistant') {
        const blocks = parseStoredAssistantBlocks(msg)
        const content = getAssistantTextFromBlocks(blocks) || parseStoredMessageContent(msg)
        const metadata = parseStoredAssistantMetadata(msg)
        return {
          id: String(msg.id),
          role: 'assistant' as const,
          content,
          blocks: blocks.length
            ? blocks
            : content
              ? [{ type: 'content' as const, content, status: 'success' as const }]
              : [],
          metadata,
        }
      }
      const userPayload = parseStoredUserMessage(msg)
      return {
        id: String(msg.id),
        role: msg.role as 'user' | 'assistant',
        content: userPayload.content,
        files: userPayload.files,
      }
    })

  const loadMessages = async (sessionId: string, options?: { force?: boolean }) => {
    const normalizedId = String(sessionId)
    if (!normalizedId) {
      setChatMessages(normalizedId, [])
      return
    }
    // 流式中直接跳过，避免 force 刷新把正在生成的消息抹掉
    if (isStreamingSession(normalizedId)) return
    try {
      const msgs = await fetchAllPages((params) =>
        listChatMsgApi({
          chat_id: normalizedId,
          order_by: JSON.stringify([{ id: 'asc' }]),
          ...params,
        }),
      )
      const mapped = mapApiMessages(msgs)
      // force 也不能覆盖流式/本地更长的缓存
      if (shouldSkipApiOverwrite(normalizedId, mapped.length)) {
        return
      }
      if (!options?.force) {
        const cached = useChatPageStore.getState().getChatMessages(normalizedId)
        if (cached.length > 0 && cached.length >= mapped.length) return
      }
      setChatMessages(normalizedId, mapped)
    } catch (e: any) {
      const cached = useChatPageStore.getState().getChatMessages(normalizedId)
      if (cached.length > 0) return
      toast.error(e.message || '加载消息失败')
      setChatMessages(normalizedId, [])
    }
  }

  const persistAssistantMessage = async (chatId: string, messageId: string, sessionNumericId: number) => {
    const assistant = useChatPageStore
      .getState()
      .getChatMessages(chatId)
      .find((msg) => msg.id === messageId)
    if (!assistant) return

    const blocks =
      assistant.blocks?.length
        ? assistant.blocks.map((block) => ({ ...block, status: block.status || ('success' as const) }))
        : assistant.content
          ? [{ type: 'content' as const, content: assistant.content, status: 'success' as const }]
          : []

    if (!blocks.length) return

    const content = serializeAssistantStoredContent(blocks, assistant.metadata)

    try {
      await saveChatCompletionsApi({
        conversation_id: sessionNumericId,
        role: 'assistant',
        content,
        token_count: assistant.metadata?.totalTokens ?? 0,
        input_tokens: assistant.metadata?.inputTokens ?? 0,
        output_tokens: assistant.metadata?.outputTokens ?? 0,
        cached_tokens: assistant.metadata?.cachedTokens ?? 0,
      })
    } catch {
      /* 保存失败不影响当前会话展示 */
    }
  }

  const switchConversation = async (sessionId: string) => {
    const normalizedId = String(sessionId)
    if (!normalizedId) return

    skipMessagesLoadRef.current = true
    setActiveId(normalizedId)
    rememberConversation(normalizedId)
    replaceRoute(normalizedId, agentId)
    await loadMessages(normalizedId, { force: true })
    if (isAgentMode) {
      renderWelcomeMessage(normalizedId, welcomeText)
    }
  }

  const resolveInitialConversationId = async () => {
    if (conversationId) return conversationId

    const remembered = useChatPageStore.getState().getActiveConversation(agentId)
    if (remembered) return remembered

    const latest = await getLatestSessionId(agentId)
    if (latest) return latest

    const id = await createChatSession(
      isAgentMode ? assistantName || '智能体对话' : `新会话 ${new Date().toLocaleString()}`,
    )
    return String(id)
  }

  const initPage = async () => {
    setPageLoading(true)
    try {
      await loadSessions()
      const agentMeta = isAgentMode ? await loadAgentMeta(agentId) : { welcome: '' }

      const targetId = await resolveInitialConversationId()
      if (!targetId) return

      setActiveId(targetId)
      rememberConversation(targetId)
      if (!conversationId) {
        skipMessagesLoadRef.current = true
        replaceRoute(targetId, agentId)
      }

      const cached = useChatPageStore.getState().getChatMessages(targetId)
      const isStreamingTarget = useChatPageStore.getState().sendingChatId === targetId
      if (cached.length > 0 && isStreamingTarget) {
        await loadMessages(targetId)
        return
      }

      await loadMessages(targetId, { force: true })
      if (isAgentMode) {
        renderWelcomeMessage(targetId, agentMeta.welcome)
      }
    } finally {
      setPageLoading(false)
    }
  }

  useEffect(() => {
    initPage()
  }, [agentId])

  useEffect(() => {
    if (!conversationId) return
    setActiveId(conversationId)
    rememberConversation(conversationId)
    // 新建会话/切换时跳过一次拉取；勿立即清 flag，避免 React StrictMode 二次 effect 强制覆盖
    if (skipMessagesLoadRef.current) {
      const skipId = conversationId
      queueMicrotask(() => {
        if (skipMessagesLoadRef.current && String(skipId) === String(conversationId)) {
          skipMessagesLoadRef.current = false
        }
      })
      return
    }
    if (isStreamingSession(conversationId)) return
    void loadMessages(conversationId, { force: true }).then(() => {
      if (isAgentMode) renderWelcomeMessage(conversationId, welcomeText)
    })
  }, [conversationId, agentId])

  useEffect(
    () => () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      previewUrlsRef.current.clear()
      detachStreamAbortController()
    },
    [],
  )

  const getPreviewUrl = (file: File) => {
    const key = fileKey(file)
    if (!previewUrlsRef.current.has(key) && isImageFile(file)) {
      previewUrlsRef.current.set(key, URL.createObjectURL(file))
    }
    return previewUrlsRef.current.get(key) || ''
  }

  const revokePreview = (file: File) => {
    const key = fileKey(file)
    const url = previewUrlsRef.current.get(key)
    if (url) {
      URL.revokeObjectURL(url)
      previewUrlsRef.current.delete(key)
    }
  }

  const addSelectedFiles = (files: FileList | File[]) => {
    setSelectedFiles((prev) => mergeSelectedFiles(prev, files))
  }

  const removeSelectedFile = (index: number) => {
    setSelectedFiles((prev) => {
      const next = [...prev]
      const [removed] = next.splice(index, 1)
      if (removed) revokePreview(removed)
      return next
    })
  }

  const handlePaste = (event: React.ClipboardEvent) => {
    const pastedFiles = collectPastedFiles(event.clipboardData)
    if (!pastedFiles.length) return
    event.preventDefault()
    event.stopPropagation()
    addSelectedFiles(pastedFiles)
  }

  const handleCreate = async () => {
    const id = await createChatSession(isAgentMode ? assistantName : `新会话 ${new Date().toLocaleString()}`)
    const sessionId = String(id)
    setActiveId(sessionId)
    rememberConversation(sessionId)
    setChatMessages(sessionId, [])
    if (isAgentMode) {
      renderWelcomeMessage(sessionId, welcomeText)
    }
    skipMessagesLoadRef.current = true
    replaceRoute(sessionId, isAgentMode ? agentId : '0')
    await loadSessions()
  }

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await deleteSessionApi([sessionId])
      if (activeId === sessionId) {
        setActiveId('')
        clearChatMessages(sessionId)
        if (embedded) {
          const nextId = await getLatestSessionId(agentId)
          if (nextId && nextId !== sessionId) {
            setActiveId(nextId)
            rememberConversation(nextId)
            await loadMessages(nextId, { force: true })
          } else {
            await handleCreate()
          }
        } else if (isAgentMode) {
          navigate(`/ai/chat?agentId=${agentId}`)
        } else {
          navigate('/ai/chat')
        }
      }
      await loadSessions()
      toast.success('删除成功')
    } catch {
      toast.error('删除失败')
    }
  }

  const handleModelChange = async (model: MODEL_META) => {
    setSelectedModel(model)
    if (activeId) {
      try {
        const userId = getUserId()
        if (!userId) return
        await updateSessionApi(activeId, buildCreateChatBody(sessionTitle, userId, agentId, model))
      } catch {
        /* ignore */
      }
    }
  }

  const handleSend = async () => {
    const text = input.trim()
    if ((!text && !selectedFiles.length) || sending) return
    if (!selectedModel?.providerId || !selectedModel?.id) {
      toast.warning('请先选择模型')
      return
    }

    const providerEnabled = modelProviderStore.providers.some(
      (provider) =>
        provider.id === selectedModel.providerId &&
        provider.isEnabled &&
        provider.config.models.some((model) => model.id === selectedModel.id && model.enabled !== false),
    )
    if (!providerEnabled) {
      toast.warning('当前模型未在模型中心启用，请前往 AI 资源配置保存并启用')
      return
    }

    let sessionId = activeId || conversationId
    if (!sessionId) {
      sessionId = String(await createChatSession(isAgentMode ? assistantName : `新会话 ${new Date().toLocaleString()}`))
      skipMessagesLoadRef.current = true
      setActiveId(sessionId)
      rememberConversation(sessionId)
      replaceRoute(sessionId, agentId)
    }

    rememberConversation(sessionId)

    const numericSessionId = Number(sessionId)
    if (!Number.isInteger(numericSessionId) || numericSessionId <= 0) {
      toast.error('会话无效，请新建对话后重试')
      return
    }

    const filesToSend = [...selectedFiles]
    const userMessage: ChatMessageItemData = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      files: filesToSend.map((file) => ({ name: file.name })),
    }
    const chatId = String(sessionId)
    const currentSession = sessions.find((item) => normalizeSessionId(item) === chatId)
    const shouldRenameSession =
      !currentSession?.title ||
      /^新会话|^新对话/.test(String(currentSession.title)) ||
      String(currentSession.title).includes(assistantName)

    setChatMessages(chatId, (prev) => [
      ...prev.filter((item) => item.id !== WELCOME_MESSAGE_ID),
      userMessage,
    ])
    setInput('')
    setSelectedFiles([])
    setSendingChatId(chatId)

    const assistantMessage: ChatMessageItemData = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: '',
      blocks: [],
      isStreaming: true,
    }
    setChatMessages(chatId, (prev) => [...prev, assistantMessage])

    let buffer = ''
    const streamUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0, cachedTokens: 0 }

    try {
      await modelProviderStore.initModels()
      abortControllerRef.current = new AbortController()
      attachStreamAbortController(abortControllerRef.current)
      await chatCompletionsApi(
        {
          conversation_id: numericSessionId,
          provider: selectedModel.providerId,
          model: selectedModel.id,
          userMessage: {
            text: userMessage.content,
            search: enableWebSearch,
            think: enableDeepThink,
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
                streamUsage.cachedTokens += Number(usage.cached_tokens ?? usage.provider_cached_tokens ?? 0) || 0
              }
              if (!reasoning && !content && !toolCall && !usage) continue

              setChatMessages(chatId, (prev) =>
                prev.map((msg) => {
                  if (msg.id !== assistantMessage.id) return msg
                  const blocks =
                    reasoning || content || toolCall
                      ? applyStreamDeltaToBlocks(msg.blocks || [], {
                          reasoning: reasoning || undefined,
                          content: content || undefined,
                          toolCall,
                        })
                      : msg.blocks || []
                  return {
                    ...msg,
                    blocks,
                    content: getAssistantTextFromBlocks(blocks) || msg.content,
                    metadata: streamUsage.totalTokens
                      ? {
                          inputTokens: streamUsage.inputTokens,
                          outputTokens: streamUsage.outputTokens,
                          totalTokens: streamUsage.totalTokens,
                          cachedTokens: streamUsage.cachedTokens,
                        }
                      : msg.metadata,
                  }
                }),
              )
            } catch {
              /* ignore malformed chunk */
            }
          }
        },
        abortControllerRef.current.signal,
        filesToSend,
      )
      setChatMessages(chatId, (prev) =>
        prev.map((msg) => (msg.id === assistantMessage.id ? { ...msg, isStreaming: false } : msg)),
      )
      await persistAssistantMessage(chatId, assistantMessage.id, numericSessionId)
      if (shouldRenameSession && text) {
        await updateSessionTitle(chatId, text)
      }
      await loadSessions()
    } catch (e: any) {
      if (e.name === 'AbortError') {
        toast.info('已停止生成')
        setChatMessages(chatId, (prev) =>
          prev.map((msg) => (msg.id === assistantMessage.id ? { ...msg, isStreaming: false } : msg)),
        )
        await persistAssistantMessage(chatId, assistantMessage.id, numericSessionId)
      } else {
        toast.error(e.message || '发送失败')
        setChatMessages(chatId, (prev) => prev.filter((msg) => msg.id !== assistantMessage.id))
      }
    } finally {
      if (useChatPageStore.getState().sendingChatId === chatId) {
        setSendingChatId(null)
      }
      setStopping(false)
      abortControllerRef.current = null
      detachStreamAbortController()
      filesToSend.forEach(revokePreview)
    }
  }

  const handleStop = () => {
    if (!stopping) {
      setStopping(true)
      abortActiveStream()
    }
  }

  const handleRetry = (_messageId: string) => {
    toast.info('重新生成功能开发中')
  }

  const handleShare = (_messageId: string) => {
    toast.info('分享功能开发中')
  }


  const historySessions = useMemo(
    () =>
      sessions.map((item) => ({
        id: normalizeSessionId(item),
        raw: item as Record<string, unknown>,
      })),
    [sessions],
  )

  if (pageLoading) {
    return <ContentLoading />
  }

  return (
    <div
      className={`chat-page${sidebarCollapsed ? ' is-sidebar-collapsed' : ''}${embedded ? ' is-embedded' : ''}`}
    >
      {embedded ? null : (
        <>
          <div className={`chat-sidebar-wrap${sidebarCollapsed ? ' is-collapsed' : ''}`}>
            <ChatHistorySidebar
              sessions={historySessions}
              activeId={displayChatId}
              loading={loading}
              search={historySearch}
              userAvatar={userAvatar}
              userName={userName}
              onSearchChange={setHistorySearch}
              onCreate={() => void handleCreate()}
              onSelect={(sessionId) => void switchConversation(sessionId)}
              onDelete={(sessionId) => void handleDeleteSession(sessionId)}
            />
          </div>

          <ToolTip
            trigger={
              <button
                type="button"
                className="chat-sidebar-toggle"
                aria-label={sidebarCollapsed ? '展开对话列表' : '收起对话列表'}
                aria-expanded={!sidebarCollapsed}
                onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
              >
                {sidebarCollapsed ? <IconChevronRight size={16} /> : <IconChevronLeft size={16} />}
              </button>
            }
          >
            {sidebarCollapsed ? '展开对话列表' : '收起对话列表'}
          </ToolTip>
        </>
      )}

      <div className="chat-body">
        <header className="chat-header">
          <div className="chat-header-inner">
            <div className="chat-header-info">
              {isAgentMode ? (
                <AgentCoverBadge cover={agentCover} size={32} />
              ) : (
                <div className="chat-session-avatar">{sessionTitle.charAt(0) || '新'}</div>
              )}
              <div className="chat-session-title">{sessionTitle}</div>
            </div>

            <div className="chat-header-model">
              {embedded ? (
                <ToolTip
                  trigger={
                    <Button
                      asIcon
                      size="sm"
                      variant="light"
                      colors="neutral"
                      title="新建对话"
                      onClick={() => void handleCreate()}
                    >
                      <IconPlus size={16} />
                    </Button>
                  }
                >
                  新建对话
                </ToolTip>
              ) : null}
              <span className="chat-header-model__label">模型选择</span>
              <Popover
                open={modelPopoverOpen}
                onOpenChange={setModelPopoverOpen}
                side="bottom"
                align="end"
                trigger={
                  <button type="button" className="chat-header-model__trigger">
                    {selectedModel ? (
                      <>
                        <span className="chat-header-model__provider">
                          {selectedModel.group || selectedModel.providerId}
                        </span>
                        <span className="chat-header-model__divider">/</span>
                        <span className="chat-header-model__name">{selectedModel.name}</span>
                      </>
                    ) : (
                      <span className="chat-header-model__placeholder">请选择模型</span>
                    )}
                    <IconChevronDown
                      size={16}
                      className={`chat-header-model__arrow${modelPopoverOpen ? ' is-open' : ''}`}
                    />
                  </button>
                }
              >
                <ModelSelector
                  value={selectedModel}
                  onChange={(model) => {
                    void handleModelChange(model)
                    setModelPopoverOpen(false)
                  }}
                  modelType="chat"
                  style={{ width: 300, maxHeight: 360, overflow: 'auto' }}
                />
              </Popover>
            </div>
          </div>
        </header>

        <main className="chat-main">
        <div className="chat-main-inner">
          {!messages.length ? (
            <div className="chat-welcome">
              <div>
                <div className="chat-welcome__icon" aria-hidden>
                  <IconMessageCircle size={44} stroke={1.5} />
                </div>
                <div>{isAgentMode ? `与 ${assistantName} 开始对话` : '开始新的对话'}</div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <ChatMessageItem
                key={msg.id}
                message={msg}
                userName={userName}
                userAvatar={userAvatar}
                assistantName={assistantName}
                agentCover={agentCover}
                isAgentMode={isAgentMode}
                onRetry={handleRetry}
                onShare={handleShare}
              />
            ))
          )}
          <div ref={messagesEndRef} />
        </div>
      </main>

      <footer className="chat-footer" onPasteCapture={handlePaste}>
        <div className="chat-footer-inner">
          {selectedFiles.length > 0 ? (
            <div className="chat-uploaded-files">
              {selectedFiles.map((file, index) => (
                <div key={`${fileKey(file)}-${index}`} className="chat-file-chip">
                  {isImageFile(file) ? (
                    <img src={getPreviewUrl(file)} alt="" className="chat-file-thumb" />
                  ) : (
                    <IconFile className="chat-file-doc-icon" size={16} />
                  )}
                  <span className="chat-file-name">{file.name}</span>
                  <Button asIcon size="sm" variant="light" colors="neutral" onClick={() => removeSelectedFile(index)}>
                    <IconX size={14} />
                  </Button>
                </div>
              ))}
            </div>
          ) : null}

          <div className="chat-input-container">
            <Textarea
              value={input}
              rows={3}
              className="w-full resize-none border-0 shadow-none focus-visible:ring-0"
              placeholder="输入消息... (Enter 发送，Shift + Enter 换行)"
              disabled={sending}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void handleSend()
                }
              }}
            />
            <div className="chat-input-toolbar">
              <div className="flex items-center gap-2">
                <ToolTip
                  trigger={
                    <Button
                      asIcon
                      className={`chat-feature-btn${enableWebSearch ? ' is-active' : ''}`}
                      variant="bordered"
                      colors={enableWebSearch ? 'primary' : 'neutral'}
                      disabled={sending}
                      onClick={() => setEnableWebSearch(!enableWebSearch)}
                    >
                      <IconSearch size={18} />
                    </Button>
                  }
                >
                  联网搜索
                </ToolTip>
                <ToolTip
                  trigger={
                    <Button
                      asIcon
                      className={`chat-feature-btn${enableDeepThink ? ' is-active' : ''}`}
                      variant="bordered"
                      colors={enableDeepThink ? 'primary' : 'neutral'}
                      disabled={sending}
                      onClick={() => setEnableDeepThink(!enableDeepThink)}
                    >
                      <IconBolt size={18} />
                    </Button>
                  }
                >
                  深度思考
                </ToolTip>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.gif,.webp,.mp3,.wav,image/*"
                  onChange={(e) => {
                    if (e.target.files?.length) addSelectedFiles(e.target.files)
                    e.target.value = ''
                  }}
                />
                <ToolTip
                  trigger={
                    <Button
                      asIcon
                      className="chat-feature-btn"
                      variant="bordered"
                      colors="neutral"
                      disabled={sending}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <IconPaperclip size={18} />
                    </Button>
                  }
                >
                  附件
                </ToolTip>
              </div>
              <div>
                {sending ? (
                  <Button colors="danger" disabled={stopping} loading={stopping} onClick={handleStop}>
                    <IconSquare size={16} />
                    停止
                  </Button>
                ) : (
                  <Button
                    disabled={!input.trim() && !selectedFiles.length}
                    onClick={() => void handleSend()}
                  >
                    <IconSend size={16} />
                    发送
                  </Button>
                )}
              </div>
            </div>
          </div>
          <div className="chat-input-hint">Enter 发送，Shift + Enter 换行，可直接粘贴图片</div>
        </div>
      </footer>
      </div>
    </div>
  )
}

export default ChatAssistantPage
